package com.anotherwhy.zero.stats

import android.content.Context

/** The stats' only storage outside the app: the last snapshot it wrote, in its private SharedPreferences. */
internal object StatsStore {
  private const val FILE = "spent_stats"
  private const val KEY_SNAPSHOT = "snapshot"

  /** Stores [json]; false when the widgets show it already, so nothing is redrawn. */
  fun write(context: Context, json: String): Boolean {
    val prefs = prefs(context)
    if (prefs.getString(KEY_SNAPSHOT, null) == json) return false
    prefs.edit().putString(KEY_SNAPSHOT, json).apply()
    return true
  }

  fun state(context: Context): StatsState? = StatsState.parse(prefs(context).getString(KEY_SNAPSHOT, null))

  private fun prefs(context: Context) =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)
}
