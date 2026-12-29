package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.screentime.ScreenTime
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.util.concurrent.Executors
import org.json.JSONArray

/** NativeScreenTime (Spent): Android's usage log for JS (src/data/screenTime.ts), read on one background thread. */
class ScreenTimeModule(context: ReactApplicationContext) : NativeScreenTimeSpec(context) {
  private val worker = Executors.newSingleThreadExecutor()

  override fun invalidate() {
    worker.shutdown()
    super.invalidate()
  }

  private val app get() = reactApplicationContext.applicationContext

  private fun work(promise: Promise, block: () -> Any?) {
    worker.execute {
      try {
        promise.resolve(block())
      } catch (e: Exception) {
        // The class names the failure; never which app was read.
        promise.reject("failed", "screenTime: ${e.javaClass.simpleName}", e)
      }
    }
  }

  override fun allowed(promise: Promise) = work(promise) { ScreenTime.allowed(app) }

  override fun openAccess(promise: Promise) =
      work(promise) {
        ScreenTime.openAccess(app)
        null
      }

  override fun read(fromMs: Double, promise: Promise) =
      work(promise) { ScreenTime.read(app, fromMs.toLong(), System.currentTimeMillis()) }

  override fun icons(ids: String, promise: Promise) = work(promise) { ScreenTime.icons(app, JSONArray(ids)) }
}
