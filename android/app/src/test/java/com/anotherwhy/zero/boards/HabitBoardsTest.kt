package com.anotherwhy.zero.boards

import android.app.Application
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import com.anotherwhy.zero.R
import com.anotherwhy.zero.boards.BoardFixtures.inDays
import com.anotherwhy.zero.boards.BoardFixtures.today
import com.anotherwhy.zero.habits.HabitFixtures.habit
import com.anotherwhy.zero.habits.HabitFixtures.snapshot
import com.anotherwhy.zero.habits.HabitStore
import com.anotherwhy.zero.habits.HabitWidgetProvider
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlertDialog

/** The week of habits and the widget of one habit, drawn from what the habits' own widget is written. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class HabitBoardsTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val context: Context = app
  private val widgets = shadowOf(AppWidgetManager.getInstance(context))

  /** Three habits: one ticked on two days before today, one with a number, one not due today. */
  private fun write() {
    val json = snapshot(habit("read", "Read"), habit("water", "Water", number = "3 of 8"))
    json.put(
        "all",
        JSONArray(
            listOf("read" to "Read", "water" to "Water", "run" to "Run").map { (id, title) ->
              JSONObject().put("id", id).put("title", title).put("number", id == "water")
            }))
    json.put(
        "before",
        JSONArray(
            (-6..-1).map { by ->
              val marks = JSONObject().put("read", if (by == -1 || by == -3) "done" else "none").put("run", "between").put("water", "short")
              JSONObject().put("day", inDays(by)).put("marks", marks)
            }))
    json.put("letters", JSONArray(listOf("S", "M", "T", "W", "T", "F", "S")))
    json.getJSONObject("words").put("ofLastDays", "{n} of the last 7 days").put("choose", "Choose a habit").put("noHabits", "No habits yet")
    HabitStore.write(context, json.toString())
  }

  private fun size(widthDp: Int, heightDp: Int) =
      Bundle().apply {
        putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp)
        putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp)
      }

  private fun draw(widget: BoardWidget, widthDp: Int, heightDp: Int, id: Int = 7): View =
      widget.draw(context, id, size(widthDp, heightDp), System.currentTimeMillis()).apply(context, FrameLayout(context))

  private fun all(view: View): List<View> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is ViewGroup -> listOf(view) + (0 until view.childCount).flatMap { all(view.getChildAt(it)) }
        else -> listOf(view)
      }

  private fun textsOf(view: View) = all(view).filterIsInstance<TextView>().map { it.text.toString() }

  private fun said(view: View) = all(view).mapNotNull { it.contentDescription?.toString() }

  private fun tap(view: View, says: String) = all(view).first { it.contentDescription?.toString() == says }.performClick()

  private fun press() = HabitWidgetProvider().onReceive(context, shadowOf(app).broadcastIntents.last())

  @Test
  fun `seven days of each habit, today's to be ticked, or three where it is narrow`() {
    write()
    val view = draw(HabitWeekWidget(), 300, 200)
    assertEquals(listOf("Habits", "Read", "Water", "Run"), textsOf(view).filter { it.length > 1 })
    assertEquals(7, textsOf(view).count { it.length == 1 })
    assertEquals(
        listOf(
            "Open Read, 2 of the last 7 days", "Mark Read as done",
            "Open Water, 0 of the last 7 days", "Open Water",
            "Open Run, 7 of the last 7 days", "Mark Run as done",
        ),
        said(view),
    )
    assertEquals(3, textsOf(draw(HabitWeekWidget(), 200, 200)).count { it.length == 1 })
    // Those there is no room for are counted in the heading; even the lowest one has a habit in it.
    assertEquals(listOf("Habits · 1 more", "Read", "Water"), textsOf(draw(HabitWeekWidget(), 200, 145)).filter { it.length > 1 })
    assertEquals(listOf("Habits · 2 more", "Read"), textsOf(draw(HabitWeekWidget(), 300, 92)).filter { it.length > 1 })
  }

  @Test
  fun `a tick on the week is a tick on the habit, shown on every widget of it`() {
    write()
    val week = widgets.createWidget(HabitWeekWidget::class.java, R.layout.spent_habit_week)
    val one = widgets.createWidget(HabitOneWidget::class.java, R.layout.spent_habit_one)
    BoardStore.setHabit(context, one, "read")
    for (id in listOf(week, one)) AppWidgetManager.getInstance(context).updateAppWidgetOptions(id, size(300, 200))
    BoardWidget.redraw(context, BoardWidget.HABITS)
    tap(widgets.getViewFor(week), "Mark Read as done")
    press()
    assertTrue("Mark Read as not done" in said(widgets.getViewFor(week)))
    assertTrue("Open Read, 3 of the last 7 days" in said(widgets.getViewFor(week)))
    tap(widgets.getViewFor(one), "Mark Read as not done")
    press()
    assertTrue("Mark Read as done" in said(widgets.getViewFor(one)))
  }

  @Test
  fun `one habit with its name, one with a number opened, and one that is gone asked for again`() {
    write()
    assertEquals(listOf("Choose a habit"), textsOf(draw(HabitOneWidget(), 60, 60)))
    BoardStore.setHabit(context, 7, "gone")
    tap(draw(HabitOneWidget(), 60, 60), "Choose a habit")
    val asked = shadowOf(app).nextStartedActivity
    assertEquals(HabitChooseActivity::class.java.name, asked.component?.className)
    assertEquals(7, asked.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0))
    BoardStore.setHabit(context, 7, "water")
    val wide = draw(HabitOneWidget(), 150, 60)
    assertEquals(listOf("Water", "3 of 8"), textsOf(wide))
    tap(wide, "Open Water")
    assertEquals(Uri.parse("zero://habit?habitId=water"), shadowOf(app).nextStartedActivity.data)
  }

  @Test
  fun `the question lists every habit, and the one chosen stays with that widget`() {
    write()
    val intent = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 9)
    val activity = Robolectric.buildActivity(HabitChooseActivity::class.java, intent).setup().get()
    val dialog = shadowOf(ShadowAlertDialog.getLatestAlertDialog())
    assertEquals("Choose a habit", dialog.title)
    assertEquals(listOf("Read", "Water", "Run"), dialog.items.toList())
    dialog.clickOnItem(2)
    shadowOf(Looper.getMainLooper()).idle()
    assertEquals("run", BoardStore.habit(context, 9))
    assertTrue(activity.isFinishing)
    assertEquals(9, shadowOf(activity).resultIntent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0))
  }

  @Test
  fun `with no habits yet, or no snapshot, nothing is asked and each widget says so`() {
    val activity = Robolectric.buildActivity(HabitChooseActivity::class.java, Intent()).setup().get()
    assertTrue(activity.isFinishing)
    assertNull(ShadowAlertDialog.getLatestAlertDialog())
    // A snapshot from the version before, without the list of all habits.
    HabitStore.write(context, snapshot().toString())
    for (widget in BoardWidget.HABITS) assertEquals(listOf("Open Spent to see today"), textsOf(draw(widget, 300, 200)))
    HabitStore.write(context, snapshot(day = "2020-01-01").put("all", JSONArray().put(JSONObject().put("id", "a").put("title", "A").put("number", false))).apply { getJSONArray("days").remove(1) }.toString())
    for (widget in BoardWidget.HABITS) assertEquals(listOf("Open Spent to see today"), textsOf(draw(widget, 300, 200)))
  }

  @Test
  fun `a day's mark comes from the days before, then from that day's list`() {
    write()
    val state = checkNotNull(HabitStore.state(context))
    assertEquals(listOf("done", "none", "between"), listOf("read" to inDays(-1), "read" to inDays(-2), "run" to inDays(-1)).map { state.markOf(it.first, it.second) })
    assertEquals("none", state.markOf("read", today()))
    assertEquals("between", state.markOf("run", today()))
    assertEquals("none", state.markOf("read", "2001-01-01"))
    assertEquals("none", state.markOf("new", inDays(-1)))
  }
}
