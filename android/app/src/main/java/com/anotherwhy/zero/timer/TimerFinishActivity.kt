package com.anotherwhy.zero.timer

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import com.anotherwhy.zero.MainActivity

/**
 * Stops a timer with no name from the widget, at the moment of the press, and opens the app on
 * "What was it?". Nothing is drawn: a widget's button may open an activity but a receiver may not.
 * Not exported, so no other app can stop a timer.
 */
class TimerFinishActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val entry = intent.getStringExtra(EXTRA_ENTRY).orEmpty()
    if (TimerStore.state(this)?.running?.id == entry) TimerStore.queueStop(this)
    TimerWidgetProvider.updateAll(applicationContext)
    startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse("zero://time?finish=1&entryId=${Uri.encode(entry)}"))
            .setClass(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    finish()
  }

  companion object {
    const val EXTRA_ENTRY = "entryId"
  }
}
