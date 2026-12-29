package com.anotherwhy.zero.timer

import android.graphics.Color
import java.util.Calendar
import java.util.Locale
import kotlin.math.max
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What the timer widget shows (written by src/features/widgets/timerPublish.ts). */
internal data class TimerState(
    val ready: Boolean,
    /** The day [dayMs] is for, YYYY-MM-DD. */
    val day: String,
    /** The time of that day before the running timer (the one below, when there are two) started. */
    val dayMs: Long,
    /** The timer started last. */
    val running: Running?,
    /** The one it runs on top of ("meanwhile"), which goes on when it stops. */
    val below: Running?,
    val quick: List<Quick>,
    val light: Face,
    val dark: Face,
    val words: Map<String, String>,
    /** Whether a running timer is shown among the notifications. */
    val notice: Boolean = false,
    /** After how long to ask whether it still goes on; 0 for never. */
    val askAfterMs: Long = 0L,
) {
  data class Running(
      val id: String,
      val title: String,
      val startAt: Long,
      /** When the time planned for its task is used up; 0 when none was planned. */
      val dueAt: Long = 0L,
      val plannedMs: Long = 0L,
  )

  data class Quick(val title: String, val taskId: String, val categoryId: String)

  /** The card's colours, from the accent colour picked in the app. */
  data class Face(val card: Int, val raise: Int, val quiet: Int)

  fun word(key: String): String = words[key].orEmpty()

  /** This state with the presses the app has not saved yet, in order. */
  fun after(actions: JSONArray): TimerState {
    var state = this
    for (i in 0 until actions.length()) {
      val action = actions.optJSONObject(i) ?: continue
      // Already in the snapshot: saved, and about to leave the queue.
      if (action.optString("id") == state.running?.id) continue
      val at = action.optLong("at")
      state =
          if (action.optString("type") == "start") {
            // Something else was started: both that ran end here.
            state
                .copy(running = state.below ?: state.running, below = null)
                .stoppedAt(at)
                .copy(running = Running(action.optString("id"), action.optString("title"), at))
          } else {
            state.stoppedAt(at)
          }
    }
    return state
  }

  private fun stoppedAt(at: Long): TimerState {
    val current = running ?: return this
    // Its time was the one below's as well, which runs on.
    if (below != null) return copy(running = below, below = null)
    val today = asOf(at)
    return today.copy(running = null, dayMs = today.dayMs + max(0L, at - max(current.startAt, startOfDay(at))))
  }

  /** As it stands on the day of [now]: a new day starts from nothing. */
  fun asOf(now: Long): TimerState = dayOf(now).let { if (it == day) this else copy(day = it, dayMs = 0L) }

  /** The day's total at [now], the running timer's share included. */
  fun totalAt(now: Long): Long {
    val today = asOf(now)
    val going = (below ?: running)?.let { max(0L, now - max(it.startAt, startOfDay(now))) } ?: 0L
    return today.dayMs + going
  }

  /** "3 h 20 min", in the app's language. */
  fun length(ms: Long): String = length(ms, ::word)

  companion object {
    /** A length in the words the app gave a widget: "hours", "minutes" and both together. */
    fun length(ms: Long, word: (String) -> String): String {
      val minutes = Math.round(ms / 60_000.0)
      val hours = minutes / 60
      val form =
          when {
            hours == 0L -> word("minutes")
            // "2 h", as the app writes it.
            minutes % 60 == 0L -> word("hours")
            else -> word("hoursMinutes")
          }
      return form.replace("{h}", hours.toString()).replace("{m}", (minutes % 60).toString())
    }

    fun parse(json: String?): TimerState? {
      if (json == null) return null
      return try {
        val o = JSONObject(json)
        val words = o.getJSONObject("words")
        TimerState(
            ready = o.optBoolean("ready"),
            day = o.getString("day"),
            dayMs = o.getLong("dayMs"),
            running = o.optJSONObject("running")?.let(::running),
            below = o.optJSONObject("below")?.let(::running),
            quick =
                o.getJSONArray("quick").let { list ->
                  (0 until list.length()).map {
                    val q = list.getJSONObject(it)
                    Quick(q.getString("title"), q.optString("taskId"), q.optString("categoryId"))
                  }
                },
            light = face(o.getJSONObject("light")),
            dark = face(o.getJSONObject("dark")),
            words = words.keys().asSequence().associateWith { words.getString(it) },
            notice = o.optBoolean("notice"),
            askAfterMs = o.optLong("askAfterMs"),
        )
      } catch (e: JSONException) {
        null
      } catch (e: IllegalArgumentException) {
        null // a colour that is not one
      } catch (e: IndexOutOfBoundsException) {
        null // an empty colour: parseColor looks at its first character
      }
    }

    private fun running(o: JSONObject) =
        Running(
            o.getString("id"),
            o.optString("title"),
            o.getLong("startAt"),
            dueAt = o.optLong("dueAt"),
            plannedMs = o.optLong("plannedMs"),
        )

    private fun face(o: JSONObject) =
        Face(
            card = Color.parseColor(o.getString("card")),
            raise = Color.parseColor(o.getString("raise")),
            quiet = Color.parseColor(o.getString("quiet")),
        )

    private fun startOfDay(at: Long): Long =
        Calendar.getInstance()
            .apply {
              timeInMillis = at
              set(Calendar.HOUR_OF_DAY, 0)
              set(Calendar.MINUTE, 0)
              set(Calendar.SECOND, 0)
              set(Calendar.MILLISECOND, 0)
            }
            .timeInMillis

    private fun dayOf(at: Long): String =
        Calendar.getInstance().run {
          timeInMillis = at
          // The app's day keys are plain digits, whatever the phone's language writes.
          String.format(
              Locale.ROOT, "%04d-%02d-%02d", get(Calendar.YEAR), get(Calendar.MONTH) + 1, get(Calendar.DAY_OF_MONTH))
        }
  }
}
