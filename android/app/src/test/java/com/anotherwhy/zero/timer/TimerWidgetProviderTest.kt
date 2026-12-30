package com.anotherwhy.zero.timer

import android.app.AlarmManager
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.TextView
import com.anotherwhy.zero.R
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.MINUTE
import com.anotherwhy.zero.timer.TimerFixtures.all
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerFixtures.snapshot
import java.util.Calendar
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * Start and Stop on the placed widget, with the app closed: the press is queued with its moment and
 * the widget shows it at once. Android 11, where a widget is one layout whose views are reused from
 * one update to the next, as a launcher does.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class TimerWidgetProviderTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private val widgets = shadowOf(AppWidgetManager.getInstance(context))
  private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))

  private fun place(): Int = widgets.createWidget(TimerWidgetProvider::class.java, R.layout.spent_timer)

  /** The app writes a snapshot, as it does after every change (TimerWidgetModule.writeSnapshot). */
  private fun publish(snapshot: JSONObject) {
    if (TimerStore.write(context, snapshot.toString())) TimerWidgetProvider.updateAll(context)
  }

  private fun send(intent: Intent) = TimerWidgetProvider().onReceive(context, intent)

  private fun pressStart(title: String = "", taskId: String = "", categoryId: String = "") =
      send(
          Intent(TimerWidgetProvider.startAction(context))
              .putExtra(TimerWidgetProvider.EXTRA_TITLE, title)
              .putExtra(TimerWidgetProvider.EXTRA_TASK, taskId)
              .putExtra(TimerWidgetProvider.EXTRA_CATEGORY, categoryId))

  private fun pressStop(entry: String? = null) =
      send(Intent(TimerWidgetProvider.stopAction(context)).putExtra(TimerWidgetProvider.EXTRA_ENTRY, entry))

  /** Later than a double tap; the phone's own clock is the one the presses are timed by. */
  private fun aMomentLater() = Thread.sleep(720)

  private fun queued(): List<JSONObject> = TimerStore.actions(context).all()

  private fun types(): List<String> = queued().map { it.getString("type") }

  private fun shown(widget: Int, id: Int): Boolean =
      widgets.getViewFor(widget).findViewById<View>(id).visibility == View.VISIBLE

  private fun text(widget: Int, id: Int): String =
      widgets.getViewFor(widget).findViewById<TextView>(id).text.toString()

  // No data yet

  @Test
  fun `placed before the app has run, it says to open the app`() {
    val widget = place()
    assertEquals("Open Spent to begin", text(widget, R.id.timer_title))
    assertTrue(!shown(widget, R.id.timer_action))
  }

  @Test
  fun `the button comes once there is data`() {
    val widget = place()
    publish(snapshot(dayMs = 20 * MINUTE))
    assertTrue(shown(widget, R.id.timer_action))
    assertEquals("20 min", text(widget, R.id.timer_total))
    assertEquals("Start timer", text(widget, R.id.timer_title))
  }

  @Test
  fun `nothing the system or a stale button sends crashes a widget with no data or broken data`() {
    val widget = place()
    for (stored in listOf(null, "", "{", "{}", snapshot().put("light", JSONObject().put("card", "")).toString())) {
      if (stored != null) TimerStore.write(context, stored)
      for (action in
          listOf(
              AppWidgetManager.ACTION_APPWIDGET_UPDATE,
              Intent.ACTION_TIME_CHANGED,
              Intent.ACTION_TIMEZONE_CHANGED,
              TimerWidgetProvider.stopAction(context),
              TimerWidgetProvider.startAction(context),
              "an action nobody sends",
          )) {
        send(Intent(action).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, intArrayOf(widget)))
      }
      send(Intent())
      assertEquals("with $stored", "Open Spent to begin", text(widget, R.id.timer_title))
    }
    assertTrue("a stop with nothing known to run is not queued", "stop" !in types())
  }

  // The presses

  @Test
  fun `Start queues the thing with its moment, and shows it running`() {
    val widget = place()
    publish(snapshot())
    val before = System.currentTimeMillis()
    pressStart("Walk", "task_1", "cat_1")
    val press = queued().single()
    assertEquals("start", press.getString("type"))
    assertEquals("Walk", press.getString("title"))
    assertEquals("task_1", press.getString("taskId"))
    assertEquals("cat_1", press.getString("categoryId"))
    assertTrue(press.getLong("at") in before..System.currentTimeMillis())
    assertEquals(press.getString("id"), TimerStore.state(context)?.running?.id)

    assertEquals("Walk", text(widget, R.id.timer_label))
    assertEquals("Walk", text(widget, R.id.timer_title))
    assertTrue(shown(widget, R.id.timer_clock))
    assertTrue(!shown(widget, R.id.timer_total))
  }

  @Test
  fun `Stop queues a stop, and shows the day's total with the time just spent`() {
    val now = System.currentTimeMillis()
    val midnight =
        Calendar.getInstance().run {
          for (field in listOf(Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND, Calendar.MILLISECOND)) set(field, 0)
          timeInMillis
        }
    // Within the day, whenever this runs: just after midnight the timer is as old as the day.
    val startAt = maxOf(midnight, now - 40 * MINUTE)
    val widget = place()
    publish(snapshot(dayMs = HOUR, running = running("e1", "Reading", startAt)))
    assertTrue(shown(widget, R.id.timer_clock))

    pressStop()
    assertEquals(listOf("stop"), types())
    val stoppedAt = queued().single().getLong("at")
    val state = checkNotNull(TimerStore.state(context))
    assertNull(state.running)
    assertEquals(HOUR + (stoppedAt - startAt), state.totalAt(stoppedAt))

    assertEquals("Time today", text(widget, R.id.timer_label))
    assertEquals(state.length(state.totalAt(stoppedAt)), text(widget, R.id.timer_total))
    assertTrue(!shown(widget, R.id.timer_clock))
  }

  @Test
  fun `two quick taps on Stop queue one stop`() {
    publish(snapshot(running = running("e1", "Reading", System.currentTimeMillis() - MINUTE)))
    pressStop()
    pressStop()
    assertEquals(listOf("stop"), types())
  }

  /** The next one's button is under the finger by then. */
  @Test
  fun `two quick taps on one of several stop that one only`() {
    val now = System.currentTimeMillis()
    publish(snapshot(running = running("e2", "Call", now - MINUTE), others = listOf(running("e1", "Reading", now - HOUR))))
    pressStop("e2")
    pressStop("e1")
    assertEquals(listOf("e2"), queued().map { it.getString("entryId") })
    aMomentLater()
    pressStop("e1")
    assertEquals(listOf("e2", "e1"), queued().map { it.getString("entryId") })
    assertEquals(emptyList<TimerState.Running>(), TimerStore.state(context)?.timers)
  }

  /** The second would leave an entry nobody made. */
  @Test
  fun `two quick taps on Start queue one start, with a name or without`() {
    publish(snapshot())
    pressStart()
    pressStart()
    assertEquals(listOf(""), queued().map { it.getString("title") })
    pressStart("Walk", "task_1", "cat_1")
    pressStart("Walk", "task_1", "cat_1")
    assertEquals(listOf("", "Walk"), queued().map { it.getString("title") })
  }

  @Test
  fun `several run at once, and one stopped by mistake goes on when it is started again at once`() {
    publish(snapshot())
    pressStart("Walk")
    pressStart("Letters")
    assertEquals(listOf("Letters", "Walk"), TimerStore.state(context)?.timers?.map { it.title })
    val letters = queued().last().getString("id")
    pressStop(letters)
    pressStart("Letters")
    assertEquals(listOf("start", "start", "stop", "resume"), types())
    assertEquals(letters, queued().last().getString("entryId"))
    assertEquals(listOf("Letters", "Walk"), TimerStore.state(context)?.timers?.map { it.title })
  }

  @Test
  fun `with no widget placed, a press left on a screen still counts and nothing crashes`() {
    publish(snapshot())
    pressStart("Walk")
    assertEquals(listOf("start"), types())
  }

  // Midnight

  @Test
  fun `a placed widget redraws just after midnight, when the day's total starts again`() {
    place()
    val alarm = checkNotNull(alarms.nextScheduledAlarm) { "no alarm scheduled" }
    val at = Calendar.getInstance().apply { timeInMillis = alarm.triggerAtTime }
    assertEquals(listOf(0, 0, 5), listOf(Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND).map(at::get))
    assertTrue(alarm.triggerAtTime > System.currentTimeMillis())
    val intent = shadowOf(alarm.operation).savedIntent
    assertEquals("${context.packageName}.timer.MIDNIGHT", intent.action)
    assertEquals(TimerWidgetProvider::class.java.name, intent.component?.className)
    send(intent)
  }

  @Test
  fun `the last widget removed takes its midnight redraw with it, and none is set without a widget`() {
    TimerWidgetProvider.updateAll(context)
    assertNull(alarms.nextScheduledAlarm)
    place()
    TimerWidgetProvider().onDisabled(context)
    assertNull(alarms.nextScheduledAlarm)
  }
}
