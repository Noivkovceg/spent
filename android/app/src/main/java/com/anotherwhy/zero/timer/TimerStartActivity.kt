package com.anotherwhy.zero.timer

import android.app.Activity
import android.os.Bundle
import android.widget.Toast
import com.anotherwhy.zero.R

/**
 * "Start timer" under the app's icon, held down: the timer starts there and then, and nothing opens.
 * With one running already, or before the app has been set up, it opens the app instead. Not exported:
 * the launcher starts it as the app itself, and no other app can start a timer.
 */
class TimerStartActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val state = TimerStore.state(this)
    if (state?.ready == true && state.running == null) {
      TimerStore.queueStart(this, "", "", "")
      TimerWidgetProvider.updateAll(applicationContext)
      Toast.makeText(applicationContext, R.string.timer_shortcut_started, Toast.LENGTH_SHORT).show()
    } else {
      packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
    }
    finish()
  }
}
