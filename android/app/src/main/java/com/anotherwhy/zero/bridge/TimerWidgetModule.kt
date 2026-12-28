package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.timer.TimerNotice
import com.anotherwhy.zero.timer.TimerStore
import com.anotherwhy.zero.timer.TimerWidgetProvider
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray

/** The app's one way into the home-screen timer (src/data/timerWidget.ts is the only caller). */
class TimerWidgetModule(context: ReactApplicationContext) : NativeTimerWidgetSpec(context) {

  override fun writeSnapshot(json: String) {
    val app = reactApplicationContext.applicationContext
    // Unchanged, the widget stays; its notification may have been allowed or swiped away since.
    if (TimerStore.write(app, json)) TimerWidgetProvider.updateAll(app) else TimerNotice.sync(app)
  }

  override fun readActions(): String = TimerStore.actions(reactApplicationContext).toString()

  override fun removeActions(ids: ReadableArray) {
    val app = reactApplicationContext.applicationContext
    TimerStore.remove(app, (0 until ids.size()).mapNotNull { ids.getString(it) }.toSet())
    TimerWidgetProvider.updateAll(app)
  }
}
