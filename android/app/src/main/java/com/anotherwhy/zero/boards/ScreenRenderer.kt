package com.anotherwhy.zero.boards

import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.screentime.ScreenTime
import com.anotherwhy.zero.timer.TimerState
import java.util.Calendar
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import org.json.JSONObject

/** Today on the phone as its own log has it: how long, how often it was unlocked, and in which apps. */
internal data class ScreenToday(val ms: Long, val unlocks: Int, val apps: List<App>) {
  data class App(val name: String, val ms: Long)

  companion object {
    /** Null until the user has allowed Spent to read the log ("Usage access"). */
    fun read(context: Context, now: Long): ScreenToday? {
      if (!ScreenTime.allowed(context)) return null
      val start =
          Calendar.getInstance().run {
            timeInMillis = now
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            timeInMillis
          }
      return parse(ScreenTime.read(context, start, now), start)
    }

    /** Adds up what [ScreenTime.read] says of the time since [start], the app used longest first. */
    fun parse(json: String, start: Long): ScreenToday {
      val o = JSONObject(json)
      val names = o.getJSONArray("apps").let { apps -> (0 until apps.length()).map { apps.getJSONObject(it).getString("name") } }
      val totals = LongArray(names.size)
      val stretches = o.getJSONArray("stretches")
      for (i in 0 until stretches.length()) {
        val stretch = stretches.getJSONArray(i)
        totals[stretch.getInt(0)] += max(0L, stretch.getLong(2) - max(start, stretch.getLong(1)))
      }
      return ScreenToday(
          ms = totals.sum(),
          unlocks = o.getJSONArray("unlocks").length(),
          // One that Android gives no name for is in the total only.
          apps = names.mapIndexed { at, name -> App(name, totals[at]) }.filter { it.name.isNotEmpty() && it.ms >= MINUTE_MS }.sortedByDescending { it.ms },
      )
    }

    private const val MINUTE_MS = 60_000L
  }
}

/** Draws today's screen time. The system asks for it every half an hour (xml/spent_screen_info), and it is read here on the phone. */
internal object ScreenRenderer {
  private const val PAGE = "zero://stats?view=phone"
  private const val HEAD_DP = 74f
  private const val ROW_DP = 34f
  private const val MOST_ROWS = 6
  private const val BAR_MAX = 1000

  fun build(context: Context, options: Bundle?, plan: PlanState?, timer: TimerState?, today: ScreenToday?): RemoteViews {
    if (plan == null || !plan.ready || timer == null) return Look.say(context, R.layout.spent_screen, plan?.word("openToSee"))
    val face = Look.face(context, plan.light, plan.dark)
    if (today == null) return Look.say(context, R.layout.spent_screen, plan.word("screenAsk"), face, PAGE)
    val sizes = LinkedHashMap<SizeF, Int>()
    sizes[SizeF(110f, 40f)] = 0
    for (rows in 1..MOST_ROWS) sizes[SizeF(110f, HEAD_DP + rows * ROW_DP)] = rows
    return Look.fitted(options, sizes) { rows ->
      Look.card(context, R.layout.spent_screen, face, PAGE).apply {
        setTextViewText(R.id.screen_title, plan.word("screen"))
        setTextColor(R.id.screen_title, face.quiet)
        setTextViewText(R.id.screen_total, timer.length(today.ms))
        val unlocks = plan.word("unlocks").replace("{n}", today.unlocks.toString())
        setViewVisibility(R.id.screen_unlocks, if (rows == 0 || today.unlocks == 0) View.GONE else View.VISIBLE)
        setTextViewText(R.id.screen_unlocks, unlocks)
        setTextColor(R.id.screen_unlocks, face.quiet)
        removeAllViews(R.id.screen_apps)
        val longest = today.apps.firstOrNull()?.ms ?: 0L
        for (app in today.apps.take(min(rows, MOST_ROWS))) {
          addView(
              R.id.screen_apps,
              RemoteViews(context.packageName, R.layout.spent_screen_row).apply {
                setTextViewText(R.id.screen_app, app.name)
                setTextColor(R.id.screen_app, Color.WHITE)
                setTextViewText(R.id.screen_length, timer.length(app.ms))
                setTextColor(R.id.screen_length, face.quiet)
                setProgressBar(R.id.screen_bar, BAR_MAX, (app.ms * BAR_MAX.toDouble() / longest).roundToInt(), false)
              },
          )
        }
      }
    }
  }
}
