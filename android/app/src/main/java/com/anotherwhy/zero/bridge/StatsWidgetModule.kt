package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.stats.StatsStore
import com.anotherwhy.zero.stats.StatsWidgetProvider
import com.facebook.react.bridge.ReactApplicationContext

/** NativeStatsWidget (Spent): stores the week's figures and redraws the home-screen stats. */
class StatsWidgetModule(context: ReactApplicationContext) : NativeStatsWidgetSpec(context) {
  override fun writeSnapshot(json: String) {
    val app = reactApplicationContext.applicationContext
    if (StatsStore.write(app, json)) StatsWidgetProvider.updateAll(app)
  }
}
