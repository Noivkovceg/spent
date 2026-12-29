package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.AppIcon
import com.anotherwhy.zero.widget.ZeroWidgetProvider
import com.facebook.react.bridge.ReactApplicationContext

/** NativeAppIcon (Spent): tells the app's mark outside the app which accent colour was picked (AppIcon). */
class AppIconModule(context: ReactApplicationContext) : NativeAppIconSpec(context) {
  override fun setAccent(name: String) {
    val app = reactApplicationContext.applicationContext
    if (AppIcon.choose(app, name)) ZeroWidgetProvider.updateAll(app)
  }
}
