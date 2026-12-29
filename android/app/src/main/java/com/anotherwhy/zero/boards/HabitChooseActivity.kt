package com.anotherwhy.zero.boards

import android.app.Activity
import android.app.AlertDialog
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitStore

/**
 * Asks which habit a widget of one habit is for: when it is placed, and again from its long press or while it
 * has none. Only the names the widgets have already are read; the app itself is not opened.
 */
class HabitChooseActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    val result = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
    // Placed all the same when nothing is chosen: the widget itself asks then.
    setResult(RESULT_OK, result)
    val state = HabitStore.state(this)
    if (id == AppWidgetManager.INVALID_APPWIDGET_ID || state == null || state.all.isEmpty()) {
      finish()
      return
    }
    val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    AlertDialog.Builder(
            this,
            if (night) android.R.style.Theme_DeviceDefault_Dialog_Alert else android.R.style.Theme_DeviceDefault_Light_Dialog_Alert,
        )
        .setTitle(state.word("choose").ifEmpty { getString(R.string.habit_one_name) })
        .setItems(state.all.map { it.title }.toTypedArray<CharSequence>()) { _, at ->
          BoardStore.setHabit(this, id, state.all[at].id)
          BoardWidget.redraw(applicationContext, BoardWidget.HABITS)
        }
        .setOnDismissListener { finish() }
        .show()
  }
}
