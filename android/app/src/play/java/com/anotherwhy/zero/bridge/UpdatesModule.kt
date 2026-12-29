package com.anotherwhy.zero.bridge

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

/** NativeUpdates in the store's build: the store updates it, and it has no internet permission. Every answer is "not here". */
class UpdatesModule(context: ReactApplicationContext) : NativeUpdatesSpec(context) {

  override fun kind(): String = "none"

  override fun latest(promise: Promise) = promise.resolve("")

  override fun download(version: String, promise: Promise) = promise.reject("failed", "updates: not in this build")

  override fun progress(): Double = 0.0

  override fun stop() = Unit

  override fun install(version: String, promise: Promise) = promise.reject("failed", "updates: not in this build")

  override fun tidy(promise: Promise) = promise.resolve(null)
}
