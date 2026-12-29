package com.anotherwhy.zero.stats

import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.timer.TimerState
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What the stats widgets show (written by src/features/widgets/statsPublish.ts): one week, in three parts. */
internal data class StatsState(
    val ready: Boolean,
    /** The week's seven days, YYYY-MM-DD. */
    val days: List<String>,
    val letters: List<String>,
    val money: Money,
    val time: Counted,
    val habits: Counted,
    val light: HabitState.Face,
    val dark: HabitState.Face,
    val words: Map<String, String>,
) {
  /** Every figure is final text; with amounts hidden there is no day and no name in it. */
  data class Money(
      val title: String,
      val brief: String,
      val figure: String,
      val note: String,
      val days: List<Double>,
      /** The change from last week, by day of the week. */
      val changes: List<String>,
      val briefChanges: List<String>,
      val top: List<Line>,
  )

  /** A part in plain numbers, for what the other widgets do with the app closed changes today's. */
  data class Counted(
      val title: String,
      val brief: String,
      val days: List<Double>,
      /** What last week had come to by the end of each of its days; empty when it had nothing. */
      val before: List<Double>,
      val top: List<Item>,
      /** "3 times", by how many; empty for the time. */
      val times: List<String>,
  )

  data class Item(val id: String, val title: String, val amount: Double, val doneToday: Boolean)

  data class Line(val title: String, val figure: String)

  /** One part as it is drawn. */
  data class Part(
      val title: String,
      val figure: String,
      val note: String,
      /** The title and the note where there is no room for them whole. */
      val brief: String,
      val briefNote: String,
      /** Seven heights, 0 to 1; empty when the days are not to be seen. */
      val bars: List<Float>,
      val top: List<Line>,
      val link: String,
  )

  fun word(key: String): String = words[key].orEmpty()

  /** Which day of the week [now] is, 0 to 6; null once the week is over: the app has not written the next one. */
  fun dayAt(now: Long): Int? = days.indexOf(HabitState.dayOf(now)).takeIf { it >= 0 }

  fun moneyOn(day: Int): Part =
      Part(
          title = money.title,
          figure = money.figure,
          note = money.note.ifEmpty { money.changes.getOrNull(day).orEmpty() },
          brief = money.brief,
          briefNote = money.note.ifEmpty { money.briefChanges.getOrNull(day).orEmpty() },
          bars = bars(money.days),
          top = money.top,
          link = "zero://stats?view=money",
      )

  /** Today's time is the timer widget's own, which goes on counting and knows what was pressed on it. */
  fun timeOn(day: Int, timer: TimerState?, now: Long): Part {
    val live = time.days.toMutableList()
    if (timer != null && timer.ready && day < live.size) live[day] = timer.totalAt(now).toDouble()
    return Part(
        title = time.title,
        figure = length(live.sum()),
        // Under a minute reads as none, as in the app.
        note = change(live.sum(), time.before, day, "", ::length) { it < 60_000 },
        brief = time.brief,
        briefNote = change(live.sum(), time.before, day, "Brief", ::length) { it < 60_000 },
        bars = bars(live),
        top = time.top.map { Line(it.title, length(it.amount)) },
        link = "zero://stats?week=${days[day]}",
    )
  }

  /** Today's ticks are the habits widget's own. */
  fun habitsOn(day: Int, state: HabitState?, now: Long): Part {
    val today = state?.on(now)
    val live = habits.days.toMutableList()
    if (today != null && day < live.size) live[day] = today.habits.count { it.done }.toDouble()
    val doneToday = today?.habits?.associate { it.id to it.done }.orEmpty()
    return Part(
        title = habits.title,
        figure = times(live.sum()),
        note = change(live.sum(), habits.before, day, "", { it.toLong().toString() }) { it < 1 },
        brief = habits.brief,
        briefNote = change(live.sum(), habits.before, day, "Brief", { it.toLong().toString() }) { it < 1 },
        bars = bars(live),
        top =
            habits.top
                .map { it.title to it.amount + if (doneToday[it.id] ?: it.doneToday) 1 else 0 }
                .filter { it.second > 0 }
                .map { Line(it.first, times(it.second)) },
        link = "zero://habits",
    )
  }

  private fun change(
      total: Double,
      before: List<Double>,
      day: Int,
      /** Which wording: whole, or the "Brief" one. */
      form: String,
      write: (Double) -> String,
      isNone: (Double) -> Boolean,
  ): String {
    val difference = total - (before.getOrNull(day) ?: return "")
    return when {
      isNone(abs(difference)) -> word("same$form")
      difference > 0 -> word("more$form").replace("{f}", write(difference))
      else -> word("less$form").replace("{f}", write(-difference))
    }
  }

  private fun times(count: Double): String = habits.times.getOrNull(count.toInt()) ?: count.toLong().toString()

  /** "3 h 20 min", in the app's language. */
  private fun length(ms: Double): String = TimerState.length(ms.toLong(), ::word)

  companion object {
    /** Heights next to the week's own largest day; money that came back on a day leaves it empty. */
    fun bars(days: List<Double>): List<Float> {
      val most = days.maxOrNull() ?: 0.0
      return days.map { if (most <= 0) 0f else min(1.0, max(0.0, it / most)).toFloat() }
    }

    fun parse(json: String?): StatsState? {
      if (json == null) return null
      return try {
        val o = JSONObject(json)
        val money = o.getJSONObject("money")
        val words = o.getJSONObject("words")
        StatsState(
            ready = o.optBoolean("ready"),
            days = o.getJSONArray("days").strings(),
            letters = o.getJSONArray("letters").strings(),
            money =
                Money(
                    title = money.getString("title"),
                    brief = money.getString("brief"),
                    figure = money.getString("figure"),
                    note = money.getString("note"),
                    days = money.getJSONArray("days").numbers(),
                    changes = money.getJSONArray("changes").strings(),
                    briefChanges = money.getJSONArray("briefChanges").strings(),
                    top = money.getJSONArray("top").objects().map { Line(it.getString("title"), it.getString("figure")) },
                ),
            time = counted(o.getJSONObject("time")),
            habits = counted(o.getJSONObject("habits")),
            light = HabitState.face(o.getJSONObject("light")),
            dark = HabitState.face(o.getJSONObject("dark")),
            words = words.keys().asSequence().associateWith(words::getString),
        )
      } catch (e: JSONException) {
        null
      } catch (e: IllegalArgumentException) {
        null // a colour that is not one
      } catch (e: IndexOutOfBoundsException) {
        null // an empty colour: parseColor looks at its first character
      }
    }

    private fun counted(o: JSONObject) =
        Counted(
            title = o.getString("title"),
            brief = o.getString("brief"),
            days = o.getJSONArray("days").numbers(),
            before = o.getJSONArray("before").numbers(),
            top =
                o.getJSONArray("top").objects().map {
                  // An activity has its length, a habit the days before today it was done on.
                  Item(
                      it.optString("id"),
                      it.getString("title"),
                      if (it.has("amount")) it.getDouble("amount") else it.getDouble("earlier"),
                      it.optBoolean("doneToday"),
                  )
                },
            times = o.optJSONArray("times")?.strings().orEmpty(),
        )

    private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map(::getJSONObject)

    private fun JSONArray.strings(): List<String> = (0 until length()).map(::getString)

    private fun JSONArray.numbers(): List<Double> = (0 until length()).map(::getDouble)
  }
}
