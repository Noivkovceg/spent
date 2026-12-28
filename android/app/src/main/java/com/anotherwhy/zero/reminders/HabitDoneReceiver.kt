package com.anotherwhy.zero.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.habits.HabitWidgetProvider

/**
 * "Done" under a habit's reminder: ticks its day without opening the app, as the widget does, and puts
 * the reminder away. Not exported; only the app's own notifications reach it.
 */
class HabitDoneReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val habitId = intent.getStringExtra(HabitWidgetProvider.EXTRA_HABIT) ?: return
    val day = intent.getStringExtra(HabitWidgetProvider.EXTRA_DAY) ?: return
    HabitStore.queue(context, habitId, day, done = true)
    HabitWidgetProvider.updateAll(context)
    intent.getStringExtra(Reminders.EXTRA_ID)?.let { NotificationManagerCompat.from(context).cancel(it.hashCode()) }
  }
}
