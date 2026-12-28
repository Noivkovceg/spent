package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.habits.HabitWidgetProvider
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray

/** The app's one way to the home-screen habits, and to what was ticked there or under a reminder (src/data/habitWidget.ts is the only caller). */
class HabitWidgetModule(context: ReactApplicationContext) : NativeHabitWidgetSpec(context) {

  override fun writeSnapshot(json: String) {
    val app = reactApplicationContext.applicationContext
    if (HabitStore.write(app, json)) HabitWidgetProvider.updateAll(app)
  }

  override fun readActions(): String = HabitStore.actions(reactApplicationContext).toString()

  override fun removeActions(ids: ReadableArray) =
      HabitStore.remove(
          reactApplicationContext.applicationContext,
          (0 until ids.size()).mapNotNull { ids.getString(it) }.toSet(),
      )
}
