package com.anotherwhy.zero.timer

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.widget.Chronometer
import android.widget.FrameLayout
import android.widget.TextView
import com.anotherwhy.zero.R
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.MINUTE
import com.anotherwhy.zero.timer.TimerFixtures.quick
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * What a placed timer draws: snapshots bound into the real layout and inflated.
 *
 * Android 11: one layout, its quick starts shown by the launcher's size (the code path before
 * Android 12's size maps, which the platform resolves).
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class TimerRendererTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  private fun state(snapshot: JSONObject): TimerState = checkNotNull(TimerState.parse(snapshot.toString()))

  private fun height(dp: Int, widthDp: Int = 330) =
      Bundle().apply {
        putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, dp)
        putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp)
      }

  private fun draw(state: TimerState?, heightDp: Int = 100, widthDp: Int = 330): View =
      TimerRenderer.build(context, height(heightDp, widthDp), state).apply(context, FrameLayout(context))

  /** Every text the widget shows: a view inside a hidden group is not shown either. */
  private fun textsOf(view: View): List<String> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is TextView -> listOf(view.text.toString())
        view is ViewGroup -> (0 until view.childCount).flatMap { textsOf(view.getChildAt(it)) }
        else -> emptyList()
      }

  private fun View.shows(id: Int): Boolean = findViewById<View>(id).visibility == View.VISIBLE

  private fun View.said(id: Int): String = findViewById<View>(id).contentDescription.toString()

  /** How long the running clock says, in milliseconds. */
  private fun View.clocked(): Long = SystemClock.elapsedRealtime() - findViewById<Chronometer>(R.id.timer_clock).base

  /** What the button with this [request] number sends to the widget's own receiver, or null when it sends nothing. */
  private fun sent(request: Int, action: String, about: String? = null): Intent? =
      PendingIntent.getBroadcast(
              context,
              request,
              Intent(context, TimerWidgetProvider::class.java)
                  .setAction(action)
                  .setData(about?.let(TimerRenderer::about)),
              PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
          )
          ?.let { shadowOf(it).savedIntent }

  @Test
  fun `with no data yet, it says to open the app, and offers nothing to press`() {
    for (heightDp in listOf(0, 60, 220)) {
      val view = draw(null, heightDp)
      assertEquals(listOf("Timer", "Open Spent to begin"), textsOf(view))
      assertTrue(!view.shows(R.id.timer_action))
    }
  }

  @Test
  fun `with no size from the launcher, it still draws`() {
    val view = TimerRenderer.build(context, null, null).apply(context, FrameLayout(context))
    assertEquals(listOf("Timer", "Open Spent to begin"), textsOf(view))
  }

  @Test
  fun `before onboarding, it says so in the app's words`() {
    val setup = snapshot(ready = false).apply { getJSONObject("words").put("openToStart", "Открой Spent") }
    assertEquals(listOf("Timer", "Открой Spent"), textsOf(draw(state(setup))))
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later, with a layout per size, it builds with and without data`() {
    for (s in listOf(null, state(snapshot(ready = false)), state(snapshot(quick = listOf(quick("Walk")))))) {
      assertEquals(R.layout.spent_timer, TimerRenderer.build(context, null, s).layoutId)
    }
  }

  @Test
  fun `with nothing running, today's total and Start`() {
    val view = draw(state(snapshot(dayMs = 3 * HOUR + 20 * MINUTE)))
    assertEquals(listOf("Time today", "3 h 20 min", "Start timer"), textsOf(view))
    assertTrue(view.shows(R.id.timer_action))
    assertEquals("Start timer", view.said(R.id.timer_action))
    val press = checkNotNull(sent(1, TimerWidgetProvider.startAction(context)))
    assertEquals("", press.getStringExtra(TimerWidgetProvider.EXTRA_TITLE))
  }

  @Test
  fun `with a timer running, its name, its clock and Stop`() {
    val startAt = System.currentTimeMillis() - 10 * MINUTE
    val view = draw(state(snapshot(running = running("e1", "Reading", startAt))))
    assertTrue(view.shows(R.id.timer_clock))
    assertTrue(!view.shows(R.id.timer_total))
    assertTrue(textsOf(view).toString(), textsOf(view).containsAll(listOf("Running", "Reading")))
    assertEquals("Stop, Reading", view.said(R.id.timer_action))
    assertTrue("${view.clocked()} ms", view.clocked() in 10 * MINUTE..11 * MINUTE)
    val press = checkNotNull(sent(1, TimerWidgetProvider.stopAction(context), about = "e1"))
    assertEquals("e1", press.getStringExtra(TimerWidgetProvider.EXTRA_ENTRY))
  }

  /** A cell high there is room for two lines: what runs is worth more than the word "Running". */
  @Test
  fun `a low widget says what runs over its clock, not under it`() {
    val s = state(snapshot(running = running("e1", "Reading", System.currentTimeMillis()), quick = listOf(quick("Walk"))))
    // Low, and with its room taken by the quick starts.
    for (heightDp in listOf(60, 118)) {
      val texts = textsOf(draw(s, heightDp))
      assertEquals("Reading", texts.first())
      assertTrue(texts.toString(), "Running" !in texts)
    }
    assertEquals(listOf("Time today", "0 min"), textsOf(draw(state(snapshot()), 60)))
  }

  @Test
  fun `the phone's time set back since the start shows a clock from nothing, not a minus`() {
    val startAt = System.currentTimeMillis() + HOUR
    val view = draw(state(snapshot(running = running("e1", "Reading", startAt))))
    assertTrue("${view.clocked()} ms", view.clocked() in 0..MINUTE)
  }

  /** A receiver may not open the app, so this one button opens a screen that stops the timer. */
  @Test
  fun `stopping a timer with no name opens the app to ask what it was`() {
    val view = draw(state(snapshot(running = running("e1", "", System.currentTimeMillis() - MINUTE))))
    assertTrue("No name yet" in textsOf(view))
    assertEquals("Stop, No name yet", view.said(R.id.timer_action))
    val opened =
        PendingIntent.getActivity(
            context,
            1,
            Intent(context, TimerFinishActivity::class.java).setData(TimerRenderer.about("e1")),
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
        )
    val intent = shadowOf(checkNotNull(opened)).savedIntent
    assertEquals("e1", intent.getStringExtra(TimerFinishActivity.EXTRA_ENTRY))
  }

  /** A launcher reuses the views of the card before: what one state hides, the next must show again. */
  @Test
  fun `drawn over the card without data, everything a state shows is there`() {
    val idle = state(snapshot(dayMs = HOUR, quick = listOf(quick("Walk"))))
    val going = state(snapshot(running = running("e1", "Reading", System.currentTimeMillis())))
    val view = draw(null, 220)
    for (s in listOf(idle, null, going, idle, going, null, idle)) {
      TimerRenderer.build(context, height(220), s).reapply(context, view)
      assertEquals("button, $s", s != null, view.shows(R.id.timer_action))
      assertEquals("clock, $s", s?.running != null, view.shows(R.id.timer_clock))
      assertEquals("total, $s", s != null && s.running == null, view.shows(R.id.timer_total))
      assertEquals("quick starts, $s", s != null, view.shows(R.id.timer_quick))
      assertTrue(view.shows(R.id.timer_one) && !view.shows(R.id.timer_rows))
    }
  }

  // Several at once

  private val now = System.currentTimeMillis()
  private val call = running("e3", "Call", now - 4 * MINUTE)
  private val before = listOf(running("e2", "", now - 20 * MINUTE), running("e1", "Reading", now - HOUR))

  @Test
  fun `each of several has its own name, clock and Stop`() {
    val view = draw(state(snapshot(running = call, others = before, quick = listOf(quick("Walk")))), 202)
    assertTrue(!view.shows(R.id.timer_one))
    val rows = view.findViewById<ViewGroup>(R.id.timer_rows)
    assertEquals(3, rows.childCount)
    assertEquals(
        listOf("Call", "No name yet", "Reading"),
        (0..2).map { rows.getChildAt(it).findViewById<TextView>(R.id.timer_row_name).text.toString() })
    assertEquals("Stop, Reading", rows.getChildAt(2).said(R.id.timer_row_stop))
    val clock = rows.getChildAt(2).findViewById<Chronometer>(R.id.timer_row_clock)
    assertTrue(SystemClock.elapsedRealtime() - clock.base in HOUR..HOUR + MINUTE)
    for (id in listOf("e3", "e1")) {
      assertEquals(
          id, sent(1, TimerWidgetProvider.stopAction(context), id)?.getStringExtra(TimerWidgetProvider.EXTRA_ENTRY))
    }
    // The room for the quick starts comes back once all have theirs.
    assertTrue(view.shows(R.id.timer_quick))
  }

  @Test
  fun `where they do not all fit, it says how many more there are`() {
    val s = state(snapshot(running = call, others = before, quick = listOf(quick("Walk"))))
    val low = textsOf(draw(s, 60))
    assertEquals("Call · 2 more", low.first())
    val view = draw(s, 118)
    assertEquals(2, view.findViewById<ViewGroup>(R.id.timer_rows).childCount)
    assertTrue(textsOf(view).toString(), "No name yet · 1 more" in textsOf(view))
    assertTrue(!view.shows(R.id.timer_quick))
  }

  @Test
  fun `a narrow widget lists them as well, with one button for a new one`() {
    val s = state(snapshot(running = call, others = before, quick = listOf(quick("Walk"), quick("Letters"))))
    val view = draw(s, 202, widthDp = 150)
    assertEquals(3, view.findViewById<ViewGroup>(R.id.timer_rows).childCount)
    assertTrue(view.shows(R.id.timer_quick_1) && !view.shows(R.id.timer_quick_2))
    assertEquals("+ New", view.findViewById<TextView>(R.id.timer_quick_text_1).text.toString())
    // The end of a line may be cut short there: the count comes first.
    assertEquals("+2 · Call", textsOf(draw(s, 60, widthDp = 150)).first())
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later, several build with a layout for every height`() {
    val many = (1..9).map { running("m$it", "Thing $it", now - it * HOUR) }
    assertEquals(
        R.layout.spent_timer,
        TimerRenderer.build(context, null, state(snapshot(running = call, others = many))).layoutId)
  }

  // The quick starts

  private val three = listOf(quick("Walk", "task_1", "cat_1"), quick("Letters"), quick("Piano", categoryId = "cat_2"))

  @Test
  fun `a tall widget offers the recent things, a low one does not`() {
    val s = state(snapshot(quick = three))
    val tall = textsOf(draw(s, 118))
    assertTrue(tall.toString(), tall.containsAll(listOf("Walk", "Letters", "Piano")))
    val low = textsOf(draw(s, 117))
    assertTrue(low.toString(), low.none { it in listOf("Walk", "Letters", "Piano") })
  }

  @Test
  fun `each quick start says what it starts, and sends that thing's own fields`() {
    val view = draw(state(snapshot(quick = three)), 220)
    assertEquals("Start Walk", view.said(R.id.timer_quick_1))
    assertEquals("Start Letters", view.said(R.id.timer_quick_2))
    assertEquals("Start Piano", view.said(R.id.timer_quick_3))
    val fields =
        listOf(TimerWidgetProvider.EXTRA_TITLE, TimerWidgetProvider.EXTRA_TASK, TimerWidgetProvider.EXTRA_CATEGORY)
    val sends =
        (10..12).map { request ->
          val press = checkNotNull(sent(request, TimerWidgetProvider.startAction(context))) { "nothing for $request" }
          fields.map(press::getStringExtra)
        }
    assertEquals(listOf(listOf("Walk", "task_1", "cat_1"), listOf("Letters", "", ""), listOf("Piano", "", "cat_2")), sends)
  }

  @Test
  fun `beside one that runs, a new one is offered first, and the thing that runs not again`() {
    val startAt = System.currentTimeMillis() - MINUTE
    val view = draw(state(snapshot(running = running("e1", "Walk", startAt), quick = three)), 220)
    assertEquals("+ New", view.findViewById<TextView>(R.id.timer_quick_text_1).text.toString())
    assertEquals("Start another timer", view.said(R.id.timer_quick_1))
    assertEquals("Letters", view.findViewById<TextView>(R.id.timer_quick_text_2).text.toString())
    assertEquals("Piano", view.findViewById<TextView>(R.id.timer_quick_text_3).text.toString())
    assertEquals("", sent(13, TimerWidgetProvider.startAction(context))?.getStringExtra(TimerWidgetProvider.EXTRA_TITLE))
  }

  @Test
  fun `with nothing recent, a tall widget has no empty row`() {
    assertTrue(!draw(state(snapshot()), 220).shows(R.id.timer_quick))
  }
}
