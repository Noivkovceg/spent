package com.anotherwhy.zero.all

import android.app.AlarmManager
import android.app.Application
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import com.anotherwhy.zero.R
import com.anotherwhy.zero.habits.HabitFixtures
import com.anotherwhy.zero.habits.HabitFixtures.habit
import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.habits.HabitWidgetProvider
import com.anotherwhy.zero.quickadd.QuickAddActivity
import com.anotherwhy.zero.timer.TimerFixtures
import com.anotherwhy.zero.timer.TimerFixtures.HOUR
import com.anotherwhy.zero.timer.TimerFixtures.running
import com.anotherwhy.zero.timer.TimerStore
import com.anotherwhy.zero.timer.TimerWidgetProvider
import com.anotherwhy.zero.widget.WidgetStore
import com.anotherwhy.zero.widget.ZeroWidgetProvider
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The card with everything: what each size of it shows, and that it follows the three widgets it is made of. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class AllWidgetProviderTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val context: Context = app
  private val manager = AppWidgetManager.getInstance(context)
  private val widgets = shadowOf(manager)
  private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))

  /** The pinned money snapshot [name], dated today. */
  private fun money(name: String): JSONObject {
    val stream = checkNotNull(javaClass.classLoader?.getResourceAsStream("widget-snapshot-contract.json"))
    val now = Date()
    return JSONObject(stream.bufferedReader(Charsets.UTF_8).use { it.readText() })
        .getJSONObject(name)
        .put("monthKey", SimpleDateFormat("yyyy-MM", Locale.US).format(now))
        .put("todayKey", SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now))
  }

  private val habits =
      HabitFixtures.snapshot(habit("a", "Read"), habit("b", "Walk"), habit("c", "Rest", done = true))

  private fun write(money: JSONObject = money("underBudget"), timer: JSONObject = TimerFixtures.snapshot(dayMs = 2 * HOUR)) {
    WidgetStore.write(context, money.toString())
    TimerStore.write(context, timer.toString())
    HabitStore.write(context, habits.toString())
  }

  private fun size(widthDp: Int, heightDp: Int) =
      Bundle().apply {
        putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp)
        putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp)
      }

  private fun draw(widthDp: Int = 320, heightDp: Int = 290): View =
      AllRenderer.build(
              context,
              size(widthDp, heightDp),
              WidgetStore.read(context),
              TimerStore.state(context),
              HabitStore.state(context),
          )
          .apply(context, FrameLayout(context))

  private fun place(): Int {
    val id = widgets.createWidget(AllWidgetProvider::class.java, R.layout.spent_all)
    manager.updateAppWidgetOptions(id, size(320, 290))
    return id
  }

  private fun textsOf(view: View): List<String> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is TextView -> listOf(view.text.toString())
        view is ViewGroup -> (0 until view.childCount).flatMap { textsOf(view.getChildAt(it)) }
        else -> emptyList()
      }

  private fun shown(view: View, id: Int) = view.findViewById<View>(id).visibility == View.VISIBLE

  @Test
  fun `with nothing written yet it says to open the app`() {
    assertEquals(listOf("Open Spent to begin"), textsOf(draw()))
  }

  @Test
  fun `the month, the timer and the habits, more of them the taller it is`() {
    write()
    val texts = textsOf(draw())
    val month = money("underBudget").getString("spentMonth")
    assertTrue(texts.toString(), texts.containsAll(listOf(month, "Time today", "2 h", "Habits", "2 left today", "Read", "Walk", "Rest")))
    // Lower, only how many are left; at its lowest, the money and the timer.
    val low = textsOf(draw(heightDp = 185))
    assertTrue(low.toString(), "2 left today" in low && "Read" !in low)
    val lowest = draw(heightDp = 121)
    assertFalse(shown(lowest, R.id.all_habits))
    assertTrue(textsOf(lowest).containsAll(listOf(month, "2 h")))
  }

  @Test
  fun `a narrow one leaves out today's spending`() {
    write()
    assertTrue(shown(draw(), R.id.all_today_group))
    assertFalse(shown(draw(widthDp = 180), R.id.all_today_group))
  }

  @Test
  fun `with amounts hidden it shows none and says so`() {
    val hidden = money("hidden")
    write(money = hidden)
    val view = draw()
    assertEquals(hidden.getString("spentMonth"), view.findViewById<TextView>(R.id.all_month).text.toString())
    assertFalse(view.findViewById<View>(R.id.all_figures).contentDescription.any(Char::isDigit))
    assertFalse(shown(view, R.id.all_budget))
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later, with a layout per size, it builds with and without data`() {
    assertEquals(R.layout.spent_all, AllRenderer.build(context, null, null, null, null).layoutId)
    write()
    val state = Triple(WidgetStore.read(context), TimerStore.state(context), HabitStore.state(context))
    assertEquals(R.layout.spent_all, AllRenderer.build(context, null, state.first, state.second, state.third).layoutId)
  }

  @Test
  fun `the plus opens the quick-add sheet, and the habits' heading their page`() {
    write()
    val view = draw()
    view.findViewById<View>(R.id.all_add).performClick()
    assertEquals(QuickAddActivity::class.java.name, shadowOf(app).nextStartedActivity.component?.className)
    view.findViewById<View>(R.id.habits_head).performClick()
    assertEquals(Uri.parse("zero://habits"), shadowOf(app).nextStartedActivity.data)
  }

  @Test
  fun `it is redrawn with each of the three it is made of, even when none of them is placed`() {
    val id = place()
    write()
    ZeroWidgetProvider.updateAll(context)
    assertTrue("2 h" in textsOf(widgets.getViewFor(id)))
    // The timer's own press, from any of its places.
    TimerWidgetProvider()
        .onReceive(
            context,
            Intent(TimerWidgetProvider.startAction(context)).putExtra(TimerWidgetProvider.EXTRA_TITLE, "Work"))
    assertTrue("Work" in textsOf(widgets.getViewFor(id)))
    assertTrue(shown(widgets.getViewFor(id), R.id.all_clock))
    // A habit ticked.
    HabitWidgetProvider()
        .onReceive(
            context,
            Intent(HabitWidgetProvider.setAction(context))
                .putExtra(HabitWidgetProvider.EXTRA_HABIT, "a")
                .putExtra(HabitWidgetProvider.EXTRA_DAY, HabitFixtures.today())
                .putExtra(HabitWidgetProvider.EXTRA_DONE, true))
    assertTrue("1 left today" in textsOf(widgets.getViewFor(id)))
  }

  @Test
  fun `a running timer with no name says so, and its button stops it`() {
    write(timer = TimerFixtures.snapshot(running = running("r", "", System.currentTimeMillis() - HOUR)))
    val view = draw()
    assertTrue("No name yet" in textsOf(view))
    assertEquals("Stop, No name yet", view.findViewById<View>(R.id.all_timer_action).contentDescription)
  }

  @Test
  fun `midnight redraws a placed one, and the last one removed takes the alarm with it`() {
    AllWidgetProvider.updateAll(context)
    assertNull(alarms.nextScheduledAlarm)
    place()
    AllWidgetProvider.updateAll(context)
    val alarm = checkNotNull(alarms.nextScheduledAlarm) { "no alarm scheduled" }
    AllWidgetProvider().onReceive(context, shadowOf(alarm.operation).savedIntent)
    assertNotNull(alarms.nextScheduledAlarm)
    AllWidgetProvider().onDisabled(context)
    assertNull(alarms.nextScheduledAlarm)
  }
}
