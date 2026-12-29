package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.updates.GitHub
import com.anotherwhy.zero.updates.Trouble
import com.anotherwhy.zero.updates.UpdateFiles
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.util.concurrent.Executors

/**
 * NativeUpdates in the build that is published on GitHub (Spent): asks there for a newer version, downloads it
 * and hands it to the phone's installer, each only when src/data/updates.ts says so. One thing at a time, on
 * one background thread. The play flavour has the twin of this class that does nothing.
 */
class UpdatesModule(context: ReactApplicationContext) : NativeUpdatesSpec(context) {
  private val worker = Executors.newSingleThreadExecutor()
  private val gitHub = GitHub()
  @Volatile private var share = 0.0
  @Volatile private var stopped = false

  private val app get() = reactApplicationContext.applicationContext

  override fun invalidate() {
    stopped = true
    worker.shutdown()
    super.invalidate()
  }

  private fun work(promise: Promise, block: () -> Any?) {
    worker.execute {
      try {
        promise.resolve(block())
      } catch (e: Trouble) {
        promise.reject(e.code, "updates: ${e.code}", e)
      } catch (e: Exception) {
        promise.reject("failed", "updates: ${e.javaClass.simpleName}", e)
      }
    }
  }

  override fun kind(): String = if (UpdateFiles.isPublished(app)) "install" else "page"

  override fun latest(promise: Promise) = work(promise) { gitHub.latest() }

  override fun download(version: String, promise: Promise) {
    stopped = false
    share = 0.0
    work(promise) {
      UpdateFiles.keepOnly(app, version)
      val whole = UpdateFiles.whole(app, version)
      if (!whole.exists()) {
        val part = UpdateFiles.part(app, version)
        gitHub.download(version, part, { share = it }) { stopped }
        part.renameTo(whole)
      }
      if (!UpdateFiles.fits(app, whole)) {
        whole.delete()
        throw Trouble("file")
      }
      null
    }
  }

  override fun progress(): Double = share

  override fun stop() {
    stopped = true
  }

  override fun install(version: String, promise: Promise) =
      work(promise) {
        val whole = UpdateFiles.whole(app, version)
        if (!whole.exists()) throw Trouble("file") // the phone emptied the cache
        UpdateFiles.install(app, whole)
        null
      }

  override fun tidy(promise: Promise) =
      work(promise) {
        UpdateFiles.tidy(app)
        null
      }
}
