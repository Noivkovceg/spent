package com.anotherwhy.zero.habits

import android.app.AlarmManager
import android.app.Application
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import com.anotherwhy.zero.MainActivity
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitFixtures.all
import com.anotherwhy.zero.habits.HabitFixtures.habit
import com.anotherwhy.zero.habits.HabitFixtures.snapshot
import com.anotherwhy.zero.habits.HabitFixtures.today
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
 * What the placed habits widget draws and does with the app closed. Android 11, where a widget is one
 * layout whose views are reused from one update to the next, as a launcher does.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class HabitWidgetProviderTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val context: Context = app
  private val widgets = shadowOf(AppWidgetManager.getInstance(context))
  private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))

  private fun size(widthDp: Int, heightDp: Int) =
      Bundle().apply {
        putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp)
        putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp)
      }

  private fun draw(snapshot: JSONObject?, widthDp: Int = 300, heightDp: Int = 180): View {
    if (snapshot != null) HabitStore.write(context, snapshot.toString())
    return HabitRenderer.build(context, size(widthDp, heightDp), HabitStore.state(context))
        .apply(context, FrameLayout(context))
  }

  private fun textsOf(view: View): List<String> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is TextView -> listOf(view.text.toString())
        view is ViewGroup -> (0 until view.childCount).flatMap { textsOf(view.getChildAt(it)) }
        else -> emptyList()
      }

  private fun cells(view: View): List<View> {
    val rows = view.findViewById<ViewGroup>(R.id.habits_rows)
    return (0 until rows.childCount)
        .map { rows.getChildAt(it) as ViewGroup }
        .flatMap { row -> (0 until row.childCount).map(row::getChildAt) }
        .filter { it.visibility == View.VISIBLE }
  }

  private fun said(view: View): List<String> = cells(view).map { it.contentDescription.toString() }

  private fun send(intent: Intent) = HabitWidgetProvider().onReceive(context, intent)

  private fun press(habitId: String, done: Boolean, day: String = today()) =
      send(
          Intent(HabitWidgetProvider.setAction(context))
              .putExtra(HabitWidgetProvider.EXTRA_HABIT, habitId)
              .putExtra(HabitWidgetProvider.EXTRA_DAY, day)
              .putExtra(HabitWidgetProvider.EXTRA_DONE, done))

  // What it draws

  @Test
  fun `with no data yet it says to open the app`() {
    assertEquals(listOf("Habits", "Open Spent to begin"), textsOf(draw(null)))
  }

  @Test
  fun `today's habits, how many are left, and what a tap on each does`() {
    val view =
        draw(snapshot(habit("a", "Read"), habit("b", "Water", number = "3 of 8"), habit("c", "Walk", done = true)))
    assertEquals(listOf("Habits", "2 left today", "Read", "Water", "3 of 8", "Walk"), textsOf(view))
    assertEquals(listOf("Mark Read as done", "Open Water, 3 of 8", "Mark Walk as not done"), said(view))
  }

  @Test
  fun `one column where it is narrow, and with more habits than room, how many besides`() {
    val many = snapshot(*(1..9).map { habit("h$it", "Habit $it") }.toTypedArray())
    assertEquals(listOf("Habits", "9 left today", "Habit 1", "8 more"), textsOf(draw(many, widthDp = 150)))
    assertEquals(
        listOf("Habits", "9 left today", "Habit 1", "Habit 2", "Habit 3", "6 more"), textsOf(draw(many, widthDp = 300)))
    // The lowest it goes: only the heading.
    assertEquals(listOf("Habits", "9 left today"), textsOf(draw(many, heightDp = 60)))
  }

  @Test
  fun `no habits for today, or a snapshot from long ago, each in the app's words`() {
    assertEquals(listOf("Habits", "Nothing to do today"), textsOf(draw(snapshot())))
    val old = snapshot(habit("a", "Read"), day = "2020-01-01").apply { getJSONArray("days").remove(1) }
    assertEquals(listOf("Habits", "Open Spent to see today"), textsOf(draw(old)))
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later, with a layout per size, it builds with and without data`() {
    assertEquals(R.layout.spent_habits, HabitRenderer.build(context, null, null).layoutId)
    HabitStore.write(context, snapshot(habit("a", "Read")).toString())
    assertEquals(R.layout.spent_habits, HabitRenderer.build(context, null, HabitStore.state(context)).layoutId)
  }

  @Test
  fun `a habit with a number opens its page in the app`() {
    val view = draw(snapshot(habit("b 1", "Water", number = "3 of 8")))
    cells(view).single().performClick()
    val opened = shadowOf(app).nextStartedActivity
    assertEquals(Uri.parse("zero://habit?habitId=b%201"), opened.data)
    assertEquals(MainActivity::class.java.name, opened.component?.className)
  }

  // The presses

  @Test
  fun `a tap ticks with the app closed, and the widget shows it, each habit in its place`() {
    val widget = widgets.createWidget(HabitWidgetProvider::class.java, R.layout.spent_habits)
    AppWidgetManager.getInstance(context).updateAppWidgetOptions(widget, size(300, 180))
    HabitStore.write(context, snapshot(habit("a", "Read"), habit("b", "Walk")).toString())
    HabitWidgetProvider.updateAll(context)
    press("a", done = true)
    val view = widgets.getViewFor(widget)
    assertEquals(listOf("Mark Read as not done", "Mark Walk as done"), said(view))
    assertTrue("1 left today" in textsOf(view))
    press("a", done = false)
    assertEquals(listOf(true, false), HabitStore.actions(context).all().map { it.getBoolean("done") })
    assertEquals(listOf("Mark Read as done", "Mark Walk as done"), said(widgets.getViewFor(widget)))
  }

  @Test
  fun `each habit's press is its own`() {
    HabitWidgetProvider.set(context, "a", "2026-01-01", true)
    HabitWidgetProvider.set(context, "b", "2026-01-02", false)
    val kept =
        listOf("a", "b").map { id ->
          val intent =
              Intent(context, HabitWidgetProvider::class.java)
                  .setAction(HabitWidgetProvider.setAction(context))
                  .setData(Uri.parse("zero-habit:$id"))
          val flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
          shadowOf(checkNotNull(PendingIntent.getBroadcast(context, 0, intent, flags))).savedIntent
        }
    assertEquals(listOf("2026-01-01", "2026-01-02"), kept.map { it.getStringExtra(HabitWidgetProvider.EXTRA_DAY) })
  }

  @Test
  fun `nothing the system or a stale button sends crashes a widget with no data or broken data`() {
    val widget = widgets.createWidget(HabitWidgetProvider::class.java, R.layout.spent_habits)
    for (stored in listOf(null, "", "{", "{}")) {
      if (stored != null) HabitStore.write(context, stored)
      for (action in
          listOf(
              AppWidgetManager.ACTION_APPWIDGET_UPDATE,
              Intent.ACTION_TIME_CHANGED,
              Intent.ACTION_TIMEZONE_CHANGED,
              HabitWidgetProvider.setAction(context),
          )) {
        send(Intent(action).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, intArrayOf(widget)))
      }
      assertTrue("Open Spent to begin" in textsOf(widgets.getViewFor(widget)))
    }
    assertEquals(0, HabitStore.actions(context).length())
  }

  // Midnight

  @Test
  fun `a placed widget goes on to the next day just after midnight, and the last one removed takes that with it`() {
    HabitWidgetProvider.updateAll(context)
    assertNull(alarms.nextScheduledAlarm)
    widgets.createWidget(HabitWidgetProvider::class.java, R.layout.spent_habits)
    val alarm = checkNotNull(alarms.nextScheduledAlarm) { "no alarm scheduled" }
    val at = Calendar.getInstance().apply { timeInMillis = alarm.triggerAtTime }
    assertEquals(listOf(0, 0, 5), listOf(Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND).map(at::get))
    send(shadowOf(alarm.operation).savedIntent)
    HabitWidgetProvider().onDisabled(context)
    assertNull(alarms.nextScheduledAlarm)
  }
}
