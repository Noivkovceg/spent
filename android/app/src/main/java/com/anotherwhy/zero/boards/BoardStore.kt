package com.anotherwhy.zero.boards

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import java.util.UUID
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * What the widgets about plans and the budget keep outside the app, in its private SharedPreferences: the
 * last snapshot of each part, the tasks ticked since, which the app saves the next time it runs
 * (src/data/services/taskTicks.ts), and what each placed widget was set to. As with the habits, what is
 * shown is the snapshot with those ticks applied, so a tick shows at once.
 */
internal object BoardStore {
  private const val TAG = "BoardStore"
  private const val FILE = "spent_boards"
  const val PLAN = "plan"
  const val BUDGET = "budget"
  private const val KEY_TICKS = "ticks"
  private const val KEY_STALE = "stale"
  private const val KEY_MONTH = "month."
  private const val KEY_HABIT = "habit."

  /** Far more ticks than anyone makes between two starts of the app; the oldest are kept. */
  private const val MOST_TICKS = 500

  private fun prefs(context: Context): SharedPreferences =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** Stores [json] as [part]; false when the widgets show it already, so nothing is redrawn. */
  @Synchronized
  fun write(context: Context, part: String, json: String): Boolean {
    val p = prefs(context)
    val stale = part == PLAN && p.getBoolean(KEY_STALE, false)
    if (p.getString(part, null) == json && !stale) return false
    val edit = p.edit().putString(part, json)
    if (stale) edit.remove(KEY_STALE)
    edit.apply()
    return true
  }

  fun plan(context: Context): PlanState? =
      PlanState.parse(prefs(context).getString(PLAN, null))?.after(ticks(context))

  fun budget(context: Context): BudgetState? = BudgetState.parse(prefs(context).getString(BUDGET, null))

  @Synchronized
  fun ticks(context: Context): JSONArray =
      try {
        JSONArray(prefs(context).getString(KEY_TICKS, "[]"))
      } catch (e: JSONException) {
        Log.w(TAG, "the queue could not be read", e)
        JSONArray()
      }

  /** Queues a tick, or taking one back; nothing when the task stands so already (two quick taps). */
  @Synchronized
  fun tick(context: Context, taskId: String, done: Boolean, at: Long) {
    if (taskId.isEmpty() || plan(context)?.isDone(taskId) == done) return
    val list = ticks(context)
    if (list.length() >= MOST_TICKS) return
    list.put(
        JSONObject()
            .put("id", UUID.randomUUID().toString().replace("-", "").take(24))
            .put("taskId", taskId)
            .put("done", done)
            .put("at", at))
    // commit, not apply: the process may be gone as soon as the tap is dealt with.
    prefs(context).edit().putString(KEY_TICKS, list.toString()).commit()
  }

  /** Forgets the ticks the app has saved; the snapshot that has them comes next and is drawn even when it is unchanged. */
  @Synchronized
  fun removeTicks(context: Context, ids: Set<String>) {
    val kept = JSONArray()
    val list = ticks(context)
    for (i in 0 until list.length()) {
      val tick = list.optJSONObject(i) ?: continue
      if (tick.optString("id") !in ids) kept.put(tick)
    }
    if (kept.length() == list.length()) return
    prefs(context).edit().putString(KEY_TICKS, kept.toString()).putBoolean(KEY_STALE, true).commit()
  }

  /** The month the arrows of widget [id] have reached, "2026-12"; null for the one it is now. */
  fun month(context: Context, id: Int): String? = prefs(context).getString(KEY_MONTH + id, null)

  fun setMonth(context: Context, id: Int, month: String?) = put(context, KEY_MONTH + id, month)

  /** The habit chosen for widget [id]. */
  fun habit(context: Context, id: Int): String? = prefs(context).getString(KEY_HABIT + id, null)

  fun setHabit(context: Context, id: Int, habitId: String?) = put(context, KEY_HABIT + id, habitId)

  private fun put(context: Context, key: String, value: String?) {
    val edit = prefs(context).edit()
    if (value == null) edit.remove(key) else edit.putString(key, value)
    edit.apply()
  }
}
