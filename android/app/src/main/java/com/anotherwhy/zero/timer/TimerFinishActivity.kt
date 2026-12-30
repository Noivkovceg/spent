package com.anotherwhy.zero.timer

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import com.anotherwhy.zero.AppActivity

/**
 * Stops a timer from the widget or its notification, at the moment of the press, and opens the app on
 * it: with no name on "What was it?", with one on its times, to be put right. Nothing is drawn: a widget's button may open an activity but a receiver may not.
 * Not exported, so no other app can stop a timer.
 */
class TimerFinishActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val entry = intent.getStringExtra(EXTRA_ENTRY).orEmpty()
    if (TimerStore.state(this)?.timers.orEmpty().any { it.id == entry }) TimerStore.queueStop(this, entry)
    TimerWidgetProvider.updateAll(applicationContext)
    val asking = if (intent.getBooleanExtra(EXTRA_NAMED, false)) "" else "finish=1&"
    startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse("zero://time?${asking}entryId=${Uri.encode(entry)}"))
            .setClass(this, AppActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    finish()
  }

  companion object {
    const val EXTRA_ENTRY = "entryId"
    const val EXTRA_NAMED = "named"
  }
}
