package com.anotherwhy.zero.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import java.util.Calendar

/**
 * Wakes a widget just after the next local midnight, so that yesterday never shows as today. Inexact
 * on purpose (no wake-up): a sleeping phone redraws as soon as it wakes, before anyone can look at it.
 */
internal object Midnight {
  fun arm(context: Context, intent: PendingIntent, at: Long = next()) {
    context.getSystemService(AlarmManager::class.java)?.set(AlarmManager.RTC, at, intent)
  }

  fun next(): Long =
      Calendar.getInstance()
          .apply {
            add(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 5)
            set(Calendar.MILLISECOND, 0)
          }
          .timeInMillis

  fun disarm(context: Context, intent: PendingIntent) {
    context.getSystemService(AlarmManager::class.java)?.cancel(intent)
  }
}
