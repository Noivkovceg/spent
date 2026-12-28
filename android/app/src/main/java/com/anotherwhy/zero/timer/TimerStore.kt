package com.anotherwhy.zero.timer

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import java.util.UUID
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * The timer widget's only storage, in the app's private SharedPreferences: the last snapshot the app
 * wrote, and the presses made on the widget since, which the app saves the next time it runs
 * (src/data/services/timerActions.ts). What the widget shows is always the snapshot with those presses
 * applied, so a press shows at once and a snapshot written meanwhile never undoes it.
 */
internal object TimerStore {
  private const val TAG = "TimerStore"
  private const val FILE = "spent_timer"
  private const val KEY_SNAPSHOT = "snapshot"
  private const val KEY_ACTIONS = "actions"
  private const val KEY_ASKED_ID = "askedId"
  private const val KEY_ASKED_AT = "askedAt"
  private const val KEY_TOLD = "told"

  /** Far more presses than anyone makes between two starts of the app; the oldest are kept. */
  private const val MOST_ACTIONS = 500

  private fun prefs(context: Context): SharedPreferences =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** Stores [json]; false when nothing in it changed, so nothing is redrawn. */
  @Synchronized
  fun write(context: Context, json: String): Boolean {
    val p = prefs(context)
    if (p.getString(KEY_SNAPSHOT, null) == json) return false
    p.edit().putString(KEY_SNAPSHOT, json).apply()
    return true
  }

  fun state(context: Context): TimerState? =
      TimerState.parse(prefs(context).getString(KEY_SNAPSHOT, null))?.after(actions(context))

  /** The entry "Still doing this?" was last asked or answered about. */
  fun askedAbout(context: Context): String? = prefs(context).getString(KEY_ASKED_ID, null)

  /** When it was, for the entry [id]; 0 when never. */
  fun askedAt(context: Context, id: String): Long =
      if (askedAbout(context) == id) prefs(context).getLong(KEY_ASKED_AT, 0L) else 0L

  fun setAsked(context: Context, id: String, at: Long) {
    prefs(context).edit().putString(KEY_ASKED_ID, id).putLong(KEY_ASKED_AT, at).commit()
  }

  /** The plans already said to be used up, of the timers going on (TimerNotice.planOf). */
  fun told(context: Context): Set<String> = prefs(context).getStringSet(KEY_TOLD, null)?.toSet().orEmpty()

  fun setTold(context: Context, plans: Set<String>) {
    prefs(context).edit().putStringSet(KEY_TOLD, plans).commit()
  }

  @Synchronized
  fun actions(context: Context): JSONArray =
      try {
        JSONArray(prefs(context).getString(KEY_ACTIONS, "[]"))
      } catch (e: JSONException) {
        Log.w(TAG, "the queue could not be read", e)
        JSONArray()
      }

  /** Queues a start; its id becomes the entry's. */
  fun queueStart(context: Context, title: String, taskId: String, categoryId: String) =
      queue(context, "start", title, taskId, categoryId)

  fun queueStop(context: Context) = queue(context, "stop", "", "", "")

  @Synchronized
  private fun queue(context: Context, type: String, title: String, taskId: String, categoryId: String) {
    val list = actions(context)
    if (list.length() >= MOST_ACTIONS) return
    list.put(
        JSONObject()
            .put("id", UUID.randomUUID().toString().replace("-", "").take(24))
            .put("type", type)
            .put("at", System.currentTimeMillis())
            .put("title", title)
            .put("taskId", taskId)
            .put("categoryId", categoryId))
    // commit, not apply: the process may be gone as soon as the receiver returns.
    prefs(context).edit().putString(KEY_ACTIONS, list.toString()).commit()
  }

  @Synchronized
  fun remove(context: Context, ids: Set<String>) {
    val kept = JSONArray()
    val list = actions(context)
    for (i in 0 until list.length()) {
      val action = list.optJSONObject(i) ?: continue
      if (action.optString("id") !in ids) kept.put(action)
    }
    prefs(context).edit().putString(KEY_ACTIONS, kept.toString()).commit()
  }
}
