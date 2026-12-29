package com.anotherwhy.zero

import android.app.Activity
import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.view.WindowManager
import kotlin.math.max

/**
 * What the app lock needs to know of the app's own window (bridge/AppLockModule): how long it was out
 * of sight, and whether its picture is kept out of the recent apps and out of screenshots. The time is
 * counted by the clock that also runs while the phone sleeps and that nobody can set back. The quick-add
 * sheet is another window and does not count. What the facts mean is decided in src/data/appLock.ts.
 */
internal object AppWindow {
  private const val FILE = "app_lock"
  private const val KEY_SECURE = "secure"

  @Volatile private var leftAt: Long? = null
  @Volatile private var awayMs: Long = 0L

  private fun prefs(context: Context): SharedPreferences =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun onHidden() {
    leftAt = SystemClock.elapsedRealtime()
  }

  fun onShown() {
    val left = leftAt ?: return
    leftAt = null
    awayMs = max(awayMs, SystemClock.elapsedRealtime() - left)
  }

  /** How long it was away before it came back, told once; -1 while it still is. */
  fun takeAwayMs(): Long {
    if (leftAt != null) return -1L
    val away = awayMs
    awayMs = 0L
    return away
  }

  /** The phone has just asked for its lock: the time until now, spent on its page, does not count. */
  fun startCountingAgain() {
    awayMs = 0L
    if (leftAt != null) leftAt = SystemClock.elapsedRealtime()
  }

  /** Kept here as well as in JavaScript, so a new window is hidden from its first frame. */
  fun setSecure(context: Context, on: Boolean) {
    prefs(context).edit().putBoolean(KEY_SECURE, on).apply()
  }

  fun applySecure(activity: Activity) {
    if (prefs(activity).getBoolean(KEY_SECURE, false)) {
      activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    } else {
      activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }
}
