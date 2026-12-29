package com.anotherwhy.zero.stats

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitRenderer
import com.anotherwhy.zero.habits.HabitState
import com.anotherwhy.zero.timer.TimerRenderer
import com.anotherwhy.zero.timer.TimerState
import kotlin.math.min
import kotlin.math.roundToInt

/** Which part of the week a stats widget is about. */
internal enum class StatsKind {
  MONEY,
  TIME,
  HABITS,
  ALL,
}

/**
 * Draws the stats of the week: its total, how that stands next to last week, a bar for each day, and
 * what the most of it was, as far as the size has room. The widget with all three gives each a line, then
 * its bars. A tap opens the page the figures are from.
 */
internal object StatsRenderer {
  private const val NARROW_DP = 110f
  private const val WIDE_DP = 250f
  /** The space above and below everything. */
  private const val EDGE_DP = 20f
  /** The title, the figure and the change: spent_stats_part. */
  private const val PART_DP = 78f
  private const val BARS_DP = 78f
  /** The room a bar has to grow in: spent_stats_bar. */
  private const val BAR_DP = 56f
  /** A day with something on it is never without a bar, and one with nothing is a mark at the foot. */
  private const val LEAST_BAR_DP = 5f
  private const val NO_BAR_DP = 2f
  private const val LINE_DP = 26f
  private const val LINE_WITH_NOTE_DP = 44f
  private const val LINE_WITH_MOST_DP = 60f
  private const val RULE_DP = 9f
  /** The text of a line (SpentStats.Line), and how far large text may enlarge it where the name would be lost. */
  private const val LINE_TEXT_SP = 13f
  private const val MOST_SCALE = 1.1f

  fun build(
      context: Context,
      options: Bundle?,
      kind: StatsKind,
      state: StatsState?,
      timer: TimerState?,
      habits: HabitState?,
      now: Long,
  ): RemoteViews {
    val day = state?.dayAt(now)
    if (state == null || !state.ready) return says(context, null, null)
    // A new week began, or the phone's date went back: nothing here is known to be true.
    if (day == null) return says(context, state, state.word("openToSee"))
    val pen = Pen(context, state, day)
    val parts =
        when (kind) {
          StatsKind.MONEY -> listOf(state.moneyOn(day))
          StatsKind.TIME -> listOf(state.timeOn(day, timer, now))
          StatsKind.HABITS -> listOf(state.habitsOn(day, habits, now))
          StatsKind.ALL -> listOf(state.moneyOn(day), state.timeOn(day, timer, now), state.habitsOn(day, habits, now))
        }
    val sizes = if (kind == StatsKind.ALL) pen.all(parts) else pen.one(parts.first())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      // The launcher picks the largest that fits, and the smallest when none does (at most 16 of them).
      return RemoteViews(sizes.entries.associate { (size, draw) -> SizeF(size.first, size.second) to draw() })
    }
    val width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    val across = if (width >= WIDE_DP) WIDE_DP else NARROW_DP
    val rooms = sizes.filterKeys { it.first == across }
    val best = rooms.keys.filter { it.second <= height }.maxByOrNull { it.second } ?: rooms.keys.minBy { it.second }
    return rooms.getValue(best)()
  }

  /** One sentence: nothing was written yet, or only for a week that is over. */
  private fun says(context: Context, state: StatsState?, words: String?): RemoteViews =
      RemoteViews(context.packageName, R.layout.spent_stats).apply {
        setOnClickPendingIntent(android.R.id.background, TimerRenderer.openApp(context))
        if (state != null) setInt(R.id.stats_card, "setColorFilter", faceOf(context, state).card)
        if (words != null) setTextViewText(R.id.stats_message, words)
        setViewVisibility(R.id.stats_message, View.VISIBLE)
        setViewVisibility(R.id.stats_body, View.GONE)
      }

  private fun faceOf(context: Context, state: StatsState): HabitState.Face {
    val mode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    return if (mode == Configuration.UI_MODE_NIGHT_YES) state.dark else state.light
  }

  /** Draws one state; every size asks it for its own views. */
  private class Pen(val context: Context, val state: StatsState, val day: Int) {
    private val face = faceOf(context, state)
    private val density = context.resources.displayMetrics.density

    fun one(part: StatsState.Part): Map<Pair<Float, Float>, () -> RemoteViews> = buildMap {
      val hasBars = part.bars.isNotEmpty()
      put(WIDE_DP to EDGE_DP + PART_DP, { card(part, part(part, bars = hasBars)) })
      put(NARROW_DP to EDGE_DP + PART_DP, { card(part, part(part, bars = false)) })
      if (hasBars) {
        put(NARROW_DP to EDGE_DP + PART_DP + BARS_DP, { card(part, part(part, bars = false), bars(part)) })
      }
      for (count in listOf(2, 3, 5)) {
        // With fewer names than that the size below says the same.
        if (part.top.size < count && count != 2 || part.top.isEmpty()) continue
        val names = part.top.take(count)
        val room = RULE_DP + count * LINE_DP
        put(WIDE_DP to EDGE_DP + PART_DP + room, { card(part, part(part, bars = hasBars), rule(), *lines(names, narrow = false)) })
        if (hasBars) {
          put(
              NARROW_DP to EDGE_DP + PART_DP + BARS_DP + room,
              { card(part, part(part, bars = false), bars(part), rule(), *lines(names, narrow = true)) },
          )
        }
      }
    }

    fun all(parts: List<StatsState.Part>): Map<Pair<Float, Float>, () -> RemoteViews> = buildMap {
      fun stack(each: (StatsState.Part) -> RemoteViews) =
          card(null, *parts.flatMapIndexed { i, part -> if (i == 0) listOf(each(part)) else listOf(rule(), each(part)) }.toTypedArray())
      val rules = 2 * RULE_DP
      for (width in listOf(NARROW_DP, WIDE_DP)) {
        val narrow = width < WIDE_DP
        fun titleOf(it: StatsState.Part) = if (narrow) it.brief else it.title
        fun noteOf(it: StatsState.Part) = if (narrow) it.briefNote else it.note
        fun whole(it: StatsState.Part, note: String = "", most: String = "") =
            line(titleOf(it), it.figure, narrow, note, most, it)
        put(width to EDGE_DP + 3 * LINE_DP, { card(null, *parts.map { whole(it) }.toTypedArray()) })
        put(width to EDGE_DP + rules + 3 * LINE_WITH_NOTE_DP, { stack { whole(it, noteOf(it)) } })
        put(width to EDGE_DP + rules + 3 * LINE_WITH_MOST_DP, { stack { whole(it, noteOf(it), most(it)) } })
      }
      put(WIDE_DP to EDGE_DP + rules + 3 * PART_DP, { stack { part(it, bars = it.bars.isNotEmpty(), open = it.link) } })
    }

    private fun most(part: StatsState.Part): String =
        part.top.firstOrNull()?.let { state.word("most").replace("{t}", it.title).replace("{f}", it.figure) }.orEmpty()

    private fun card(part: StatsState.Part?, vararg rows: RemoteViews): RemoteViews =
        RemoteViews(context.packageName, R.layout.spent_stats).apply {
          val open = part?.link ?: "zero://stats?view=money"
          setOnClickPendingIntent(android.R.id.background, HabitRenderer.open(context, open))
          setInt(R.id.stats_card, "setColorFilter", face.card)
          // Said each time, as everything here: a redraw reuses the views.
          setViewVisibility(R.id.stats_message, View.GONE)
          setViewVisibility(R.id.stats_body, View.VISIBLE)
          removeAllViews(R.id.stats_body)
          rows.forEach { addView(R.id.stats_body, it) }
        }

    /** The total and how it stands, with its days beside it where they fit. */
    private fun part(part: StatsState.Part, bars: Boolean, open: String? = null): RemoteViews =
        RemoteViews(context.packageName, R.layout.spent_stats_part).apply {
          setTextViewText(R.id.stats_title, part.title)
          setTextColor(R.id.stats_title, face.quiet)
          setTextViewText(R.id.stats_figure, part.figure)
          setTextViewText(R.id.stats_note, part.note)
          setTextColor(R.id.stats_note, face.quiet)
          setContentDescription(R.id.stats_part, spoken(part.title, part.figure, part.note))
          setViewVisibility(R.id.stats_side, if (bars) View.VISIBLE else View.GONE)
          removeAllViews(R.id.stats_side)
          if (bars) addView(R.id.stats_side, bars(part))
          if (open != null) setOnClickPendingIntent(R.id.stats_part, HabitRenderer.open(context, open))
        }

    /** A bar for each day of the week, today's in the bright colour, those to come only marked. */
    private fun bars(part: StatsState.Part): RemoteViews =
        RemoteViews(context.packageName, R.layout.spent_stats_bars).apply {
          removeAllViews(R.id.stats_bars)
          part.bars.forEachIndexed { at, height ->
            val dp = if (height > 0) maxOf(LEAST_BAR_DP, height * BAR_DP) else NO_BAR_DP
            addView(
                R.id.stats_bars,
                RemoteViews(context.packageName, R.layout.spent_stats_bar).apply {
                  // The picture fills what the space over it leaves: a bar of any height, on every Android.
                  setViewPadding(R.id.stats_bar, 0, ((BAR_DP - dp) * density).roundToInt(), 0, 0)
                  setInt(
                      R.id.stats_bar,
                      "setColorFilter",
                      if (height <= 0) face.raise else if (at == day) face.mark else face.quiet,
                  )
                  setTextViewText(R.id.stats_letter, state.letters.getOrNull(at).orEmpty())
                  setTextColor(R.id.stats_letter, if (at == day) face.mark else face.quiet)
                },
            )
          }
        }

    private fun rule(): RemoteViews =
        RemoteViews(context.packageName, R.layout.spent_stats_rule).apply {
          setInt(R.id.stats_rule, "setColorFilter", face.raise)
        }

    private fun lines(names: List<StatsState.Line>, narrow: Boolean): Array<RemoteViews> =
        names.map { line(it.title, it.figure, narrow) }.toTypedArray()

    /** [of]: the part a line stands for whole; a tap on it opens that part's page. */
    private fun line(
        title: String,
        figure: String,
        narrow: Boolean,
        note: String = "",
        most: String = "",
        of: StatsState.Part? = null,
    ): RemoteViews =
        RemoteViews(context.packageName, R.layout.spent_stats_line).apply {
          setTextViewText(R.id.stats_line_title, title)
          setTextViewText(R.id.stats_line_figure, figure)
          val scale = context.resources.configuration.fontScale
          for (id in listOf(R.id.stats_line_title, R.id.stats_line_figure)) {
            // Next to a figure in large letters a narrow line has room for no name at all.
            setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, LINE_TEXT_SP * if (narrow) min(scale, MOST_SCALE) else scale)
          }
          for ((id, words) in listOf(R.id.stats_line_note to note, R.id.stats_line_most to most)) {
            setViewVisibility(id, if (words.isEmpty()) View.GONE else View.VISIBLE)
            setTextViewText(id, words)
            setTextColor(id, face.quiet)
          }
          setContentDescription(R.id.stats_line, spoken(of?.title ?: title, figure, if (note.isEmpty()) "" else of?.note ?: note, most))
          if (of != null) setOnClickPendingIntent(R.id.stats_line, HabitRenderer.open(context, of.link))
        }

    /** With amounts hidden the note says so; a row of dots is nothing to say. */
    private fun spoken(title: String, figure: String, vararg more: String): String =
        (listOf(title, figure.takeUnless { state.money.note.isNotEmpty() && it == state.money.figure }.orEmpty()) + more)
            .filter { it.isNotEmpty() }
            .joinToString(". ")
  }
}
