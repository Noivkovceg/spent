package com.anotherwhy.zero.reminders

import android.app.AlarmManager
import android.app.PendingIntent
import android.os.Build

/**
 * Wakes the phone for [intent] at [at], to the minute. An inexact alarm may come up to an hour late
 * (seen on Android 14: a window of an hour), which is no use for "in 10 minutes" or "the time you
 * planned is up". Where the phone refuses an exact one, the inexact one is still better than none.
 */
internal fun AlarmManager.wakeAt(at: Long, intent: PendingIntent) {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || canScheduleExactAlarms()) {
    try {
      setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
      return
    } catch (e: SecurityException) {
      // Taken back between the check and here.
    }
  }
  setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
}
