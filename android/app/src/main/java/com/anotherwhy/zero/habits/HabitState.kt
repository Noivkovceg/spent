package com.anotherwhy.zero.habits

import android.graphics.Color
import com.anotherwhy.zero.reminders.WallClock
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What the habits widget shows (written by src/features/widgets/habitPublish.ts). */
internal data class HabitState(
    /** Today when it was written and the days after it, so the widget goes on while the app stays closed. */
    val days: List<Day>,
    val light: Face,
    val dark: Face,
    /** "2 left today", by how many are left: the app's own plurals. */
    val left: List<String>,
    val words: Map<String, String>,
) {
  /** One day's habits, those still to do when the app wrote them first. */
  data class Day(val day: String, val habits: List<Habit>) {
    val left: Int
      get() = habits.count { !it.done && !it.over }
  }

  data class Habit(
      val id: String,
      val title: String,
      val done: Boolean,
      /** Skipped, missed or over its limit: nothing left to do, but not done either. */
      val over: Boolean,
      /** "3 of 8" for a habit with a number, which is said in the app; empty for a yes or no. */
      val number: String,
  )

  /** The card's colours, from the accent colour picked in the app. */
  data class Face(val card: Int, val raise: Int, val quiet: Int, val mark: Int)

  fun word(key: String): String = words[key].orEmpty()

  /** The day of [now], or null when the app wrote nothing for it: it was last open a week ago. */
  fun on(now: Long): Day? = dayOf(now).let { today -> days.firstOrNull { it.day == today } }

  fun habit(id: String, day: String): Habit? = days.firstOrNull { it.day == day }?.habits?.firstOrNull { it.id == id }

  /**
   * This state with the presses the app has not saved yet. Each habit keeps its place: one just
   * ticked must not make way for another under the finger.
   */
  fun after(actions: JSONArray): HabitState {
    val pressed = HashMap<Pair<String, String>, Boolean>()
    for (i in 0 until actions.length()) {
      val action = actions.optJSONObject(i) ?: continue
      pressed[action.optString("habitId") to action.optString("day")] = action.optBoolean("done")
    }
    if (pressed.isEmpty()) return this
    return copy(
        days =
            days.map { day ->
              day.copy(
                  habits =
                      day.habits.map { habit ->
                        pressed[habit.id to day.day]?.let { habit.copy(done = it, over = false) } ?: habit
                      })
            })
  }

  companion object {
    /** The day key of [at] on this phone, as the app writes it. */
    fun dayOf(at: Long): String = WallClock.of(at).take(10)

    fun parse(json: String?): HabitState? {
      if (json == null) return null
      return try {
        val o = JSONObject(json)
        val words = o.getJSONObject("words")
        val left = words.getJSONArray("left")
        HabitState(
            days = o.getJSONArray("days").objects().map(::day),
            light = face(o.getJSONObject("light")),
            dark = face(o.getJSONObject("dark")),
            left = (0 until left.length()).map(left::getString),
            words = words.keys().asSequence().filter { it != "left" }.associateWith(words::getString),
        )
      } catch (e: JSONException) {
        null
      } catch (e: IllegalArgumentException) {
        null // a colour that is not one
      } catch (e: IndexOutOfBoundsException) {
        null // an empty colour: parseColor looks at its first character
      }
    }

    private fun day(o: JSONObject) =
        Day(
            day = o.getString("day"),
            // Sorting keeps the user's own order within each part.
            habits = o.getJSONArray("habits").objects().map(::habit).sortedBy { it.done || it.over },
        )

    private fun habit(o: JSONObject) =
        Habit(o.getString("id"), o.getString("title"), o.getBoolean("done"), o.getBoolean("over"), o.getString("number"))

    private fun face(o: JSONObject) =
        Face(
            card = Color.parseColor(o.getString("card")),
            raise = Color.parseColor(o.getString("raise")),
            quiet = Color.parseColor(o.getString("quiet")),
            mark = Color.parseColor(o.getString("mark")),
        )

    private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map(::getJSONObject)
  }
}
