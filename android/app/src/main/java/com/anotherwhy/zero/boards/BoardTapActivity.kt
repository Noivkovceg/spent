package com.anotherwhy.zero.boards

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import com.anotherwhy.zero.AppActivity

/**
 * A tap on a row of the task list or the schedule: ticks the task, or opens it in the app. A scrolling list
 * has one intent for all of its rows, and only an activity may open another one from the home screen, so both
 * come through here. Nothing is drawn. Not exported, so no other app can tick a task.
 */
class BoardTapActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val task = intent.getStringExtra(EXTRA_TASK).orEmpty()
    val link = intent.getStringExtra(EXTRA_LINK).orEmpty()
    if (task.isNotEmpty()) {
      BoardStore.tick(this, task, intent.getBooleanExtra(EXTRA_DONE, true), System.currentTimeMillis())
      BoardWidget.redraw(applicationContext, BoardWidget.PLAN)
    } else if (link.isNotEmpty()) {
      startActivity(
          Intent(Intent.ACTION_VIEW, Uri.parse(link))
              .setClass(this, AppActivity::class.java)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    finish()
  }

  companion object {
    const val EXTRA_TASK = "taskId"
    const val EXTRA_DONE = "done"
    const val EXTRA_LINK = "link"

    fun intent(context: Context): Intent =
        Intent(context, BoardTapActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
  }
}
