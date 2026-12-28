package com.anotherwhy.zero.habits

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import java.util.UUID
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * The habits' only storage outside the app, in its private SharedPreferences: the last snapshot the
 * app wrote, and what was ticked since on the widget or under a reminder, which the app saves the next
 * time it runs (src/data/services/habitActions.ts). What the widget shows is always the snapshot with
 * those presses applied, so a tick shows at once and a snapshot written meanwhile never undoes it.
 */
internal object HabitStore {
  private const val TAG = "HabitStore"
  private const val FILE = "spent_habits"
  private const val KEY_SNAPSHOT = "snapshot"
  private const val KEY_ACTIONS = "actions"
  private const val KEY_STALE = "stale"

  /** Far more presses than anyone makes between two starts of the app; the oldest are kept. */
  private const val MOST_ACTIONS = 500

  private fun prefs(context: Context): SharedPreferences =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** Stores [json]; false when the widget shows it already, so nothing is redrawn. */
  @Synchronized
  fun write(context: Context, json: String): Boolean {
    val p = prefs(context)
    if (p.getString(KEY_SNAPSHOT, null) == json && !p.getBoolean(KEY_STALE, false)) return false
    p.edit().putString(KEY_SNAPSHOT, json).remove(KEY_STALE).apply()
    return true
  }

  fun state(context: Context): HabitState? =
      HabitState.parse(prefs(context).getString(KEY_SNAPSHOT, null))?.after(actions(context))

  /** Whether the habit is ticked on [day], as far as is known without the app. */
  fun isDone(context: Context, habitId: String, day: String): Boolean {
    val list = actions(context)
    for (i in list.length() - 1 downTo 0) {
      val action = list.optJSONObject(i) ?: continue
      // The last press on it counts, also on a day past the snapshot's.
      if (action.optString("habitId") == habitId && action.optString("day") == day) return action.optBoolean("done")
    }
    return state(context)?.habit(habitId, day)?.done == true
  }

  @Synchronized
  fun actions(context: Context): JSONArray =
      try {
        JSONArray(prefs(context).getString(KEY_ACTIONS, "[]"))
      } catch (e: JSONException) {
        Log.w(TAG, "the queue could not be read", e)
        JSONArray()
      }

  /** Queues a tick, or taking one back; nothing when the habit stands so already (two quick taps). */
  @Synchronized
  fun queue(context: Context, habitId: String, day: String, done: Boolean) {
    if (habitId.isEmpty() || day.isEmpty() || isDone(context, habitId, day) == done) return
    val list = actions(context)
    if (list.length() >= MOST_ACTIONS) return
    list.put(
        JSONObject()
            .put("id", UUID.randomUUID().toString().replace("-", "").take(24))
            .put("habitId", habitId)
            .put("day", day)
            .put("done", done))
    // commit, not apply: the process may be gone as soon as the receiver returns.
    prefs(context).edit().putString(KEY_ACTIONS, list.toString()).commit()
  }

  /**
   * Forgets the presses the app has saved. The widget is not redrawn here, or the tick would vanish
   * until the snapshot that has it comes a moment later: that one is drawn even when it is unchanged.
   */
  @Synchronized
  fun remove(context: Context, ids: Set<String>) {
    val kept = JSONArray()
    val list = actions(context)
    for (i in 0 until list.length()) {
      val action = list.optJSONObject(i) ?: continue
      if (action.optString("id") !in ids) kept.put(action)
    }
    if (kept.length() == list.length()) return
    prefs(context).edit().putString(KEY_ACTIONS, kept.toString()).putBoolean(KEY_STALE, true).commit()
  }
}
