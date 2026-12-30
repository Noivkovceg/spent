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
    /** The finished time of that day, up to where the first of the running timers started. */
    val dayMs: Long,
    /** The timers that run, the one started last first. */
    val timers: List<Running>,
    /** The one stopped last, while going on with it can still be a stop taken back. */
    val stopped: Stopped?,
    val quick: List<Quick>,
    val light: Face,
    val dark: Face,
    val words: Map<String, String>,
    /** Whether a running timer is shown among the notifications. */
    val notice: Boolean = false,
    /** After how long to ask whether it still goes on; 0 for never. */
    val askAfterMs: Long = 0L,
    /** What ran until a press the app has not saved yet. */
    private val ended: List<LongRange> = emptyList(),
) {
  data class Running(
      val id: String,
      val title: String,
      val startAt: Long,
      /** When the time planned for its task is used up; 0 when none was planned. */
      val dueAt: Long = 0L,
      val plannedMs: Long = 0L,
      /** From where it is not in the day's finished time yet: later than its start when it was stopped and goes on. */
      val countedFrom: Long = startAt,
  )

  data class Stopped(val timer: Running, val at: Long)

  data class Quick(val title: String, val taskId: String, val categoryId: String)

  /** The card's colours, from the accent colour picked in the app. */
  data class Face(val card: Int, val raise: Int, val quiet: Int)

  fun word(key: String): String = words[key].orEmpty()

  /** The timer started last. */
  val running: Running?
    get() = timers.firstOrNull()

  /** The timer's own words, or that it has none. */
  fun nameOf(timer: Running): String = timer.title.ifEmpty { word("noName") }

  /** The timer stopped so short a time before [now] that starting it again is taking the stop back; null for none. */
  fun slip(now: Long): Running? = stopped?.takeIf { now - it.at in 0..SLIP_MS }?.timer

  /** This state with the presses the app has not saved yet, in order. */
  fun after(actions: JSONArray): TimerState {
    var state = this
    for (i in 0 until actions.length()) {
      val action = actions.optJSONObject(i) ?: continue
      val at = action.optLong("at")
      val entry = action.optString("entryId")
      state =
          when (action.optString("type")) {
            "start" -> state.started(Running(action.optString("id"), action.optString("title"), at))
            "stop" -> state.stoppedAt(at, if (entry.isEmpty()) state.running else state.timers.find { it.id == entry })
            "resume" -> state.resumed(entry)
            else -> state
          }
    }
    return state
  }

  private fun started(timer: Running): TimerState {
    // Already in the snapshot: saved, and about to leave the queue. Or the same thing, which runs once.
    val runs = timers.any { it.id == timer.id || (timer.title.isNotEmpty() && it.title == timer.title) }
    return if (runs) this else copy(timers = listOf(timer) + timers)
  }

  private fun stoppedAt(at: Long, timer: Running?): TimerState {
    if (timer == null) return this
    return copy(
        timers = timers - timer,
        stopped = Stopped(timer, at),
        ended = if (at > timer.countedFrom) ended + listOf(timer.countedFrom..at) else ended,
    )
  }

  private fun resumed(id: String): TimerState {
    val back = stopped?.takeIf { it.timer.id == id } ?: return this
    val timer = back.timer.copy(countedFrom = max(back.timer.countedFrom, back.at))
    return copy(timers = (timers + timer).sortedByDescending { it.startAt }, stopped = null)
  }

  /** The day's total at [now], the running timers' share included: every minute once, however many ran in it. */
  fun totalAt(now: Long): Long {
    var total = if (dayOf(now) == day) dayMs else 0L
    // A new day starts from nothing.
    var upTo = startOfDay(now)
    for (span in (ended + timers.map { it.countedFrom..now }).sortedBy { it.first }) {
      total += max(0L, span.last - max(span.first, upTo))
      upTo = max(upTo, span.last)
    }
    return total
  }

  /** "3 h 20 min", in the app's language. */
  fun length(ms: Long): String = length(ms, ::word)

  companion object {
    /** As the app's own (src/domain/time.ts SLIP_MS): a stop taken back this soon was a slip. */
    const val SLIP_MS = 2 * 60_000L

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
            timers = timers(o),
            stopped = o.optJSONObject("stopped")?.let { Stopped(running(it), it.getLong("endAt")) },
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

    private fun timers(o: JSONObject): List<Running> {
      // Written by a version with one timer, and another beneath it at most, until the app next runs.
      if (!o.has("timers")) return listOf("running", "below").mapNotNull { o.optJSONObject(it) }.map(::running)
      val list = o.getJSONArray("timers")
      return (0 until list.length()).map { running(list.getJSONObject(it)) }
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
