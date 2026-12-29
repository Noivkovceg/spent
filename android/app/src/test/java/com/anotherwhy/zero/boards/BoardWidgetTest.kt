package com.anotherwhy.zero.boards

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
import android.widget.ImageView
import android.widget.TextView
import com.anotherwhy.zero.AppActivity
import com.anotherwhy.zero.R
import com.anotherwhy.zero.boards.BoardFixtures.budget
import com.anotherwhy.zero.boards.BoardFixtures.budgetDay
import com.anotherwhy.zero.boards.BoardFixtures.inDays
import com.anotherwhy.zero.boards.BoardFixtures.item
import com.anotherwhy.zero.boards.BoardFixtures.plan
import com.anotherwhy.zero.boards.BoardFixtures.task
import com.anotherwhy.zero.boards.BoardFixtures.today
import com.anotherwhy.zero.quickadd.QuickAddActivity
import java.util.Calendar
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

/**
 * What the widgets about plans and the budget draw and do with the app closed. Android 11, where a widget is
 * one layout whose views are reused from one update to the next, as a launcher does.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class BoardWidgetTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val context: Context = app
  private val manager = AppWidgetManager.getInstance(context)
  private val widgets = shadowOf(manager)
  private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))
  private val now = System.currentTimeMillis()

  private fun write(json: JSONObject, part: String = BoardStore.PLAN) = BoardStore.write(context, part, json.toString())

  private fun size(widthDp: Int, heightDp: Int) =
      Bundle().apply {
        putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp)
        putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp)
      }

  private fun draw(widget: BoardWidget, widthDp: Int = 300, heightDp: Int = 300, id: Int = 7): View =
      widget.draw(context, id, size(widthDp, heightDp), now).apply(context, FrameLayout(context))

  private fun all(view: View): List<View> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is ViewGroup -> listOf(view) + (0 until view.childCount).flatMap { all(view.getChildAt(it)) }
        else -> listOf(view)
      }

  private fun textsOf(view: View) =
      all(view).filterIsInstance<TextView>().map { it.text.toString() }.filter { it.isNotEmpty() }

  private fun said(view: View) = all(view).mapNotNull { it.contentDescription?.toString() }.filter { it.isNotEmpty() }

  private fun tap(view: View, says: String) = all(view).first { it.contentDescription?.toString() == says }.performClick()

  private fun opened(): Uri? {
    val intent = shadowOf(app).nextStartedActivity ?: return null
    if (intent.component?.className != BoardTapActivity::class.java.name) {
      assertEquals(AppActivity::class.java.name, intent.component?.className)
      return intent.data
    }
    // A row's tap goes through our own activity, which draws nothing and is gone at once.
    val activity = Robolectric.buildActivity(BoardTapActivity::class.java, intent).create().get()
    assertTrue(activity.isFinishing)
    return shadowOf(activity).nextStartedActivity?.data
  }

  // All of them

  private val everyWidget = BoardWidget.PLAN + BoardWidget.BUDGET + BoardWidget.HABITS

  @Test
  fun `before the app has written anything each says to open it, and a tap does`() {
    for (widget in everyWidget) {
      val view = draw(widget)
      assertEquals(widget.javaClass.simpleName, listOf("Open Spent to begin"), textsOf(view))
      view.performClick()
      assertEquals(AppActivity::class.java.name, shadowOf(app).nextStartedActivity.component?.className)
    }
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later, with a layout per size, each builds with and without data`() {
    for (widget in everyWidget) widget.draw(context, 7, null, now)
    write(plan(tasks = listOf(task("a", "Read", day = today())), items = mapOf(0 to listOf(item("Read", task = "a")))))
    write(budget(budgetDay(today(), "120")), BoardStore.BUDGET)
    for (widget in everyWidget) widget.draw(context, 7, null, now)
  }

  @Test
  @Config(sdk = [34])
  fun `on Android 12 and later the lists hold everything and scroll`() {
    write(plan(tasks = (1..30).map { task("t$it", "Task $it") }))
    val view = draw(TasksWidget(), heightDp = 200)
    // Which of the sizes is drawn is the launcher's choice; the list of the largest is there to be seen.
    val views = TasksWidget().draw(context, 7, size(300, 200), now)
    assertEquals(R.layout.spent_board_list, views.layoutId)
    assertTrue("To do" in textsOf(view))
  }

  @Test
  fun `nothing the system or a stale button sends crashes one with no data or broken data`() {
    for (widget in everyWidget) {
      val id = widgets.createWidget(widget.javaClass, R.layout.spent_board_list)
      for (stored in listOf(null, "", "{", "{}")) {
        if (stored != null) for (part in listOf(BoardStore.PLAN, BoardStore.BUDGET)) BoardStore.write(context, part, stored)
        for (action in
            listOf(
                AppWidgetManager.ACTION_APPWIDGET_UPDATE,
                Intent.ACTION_TIME_CHANGED,
                Intent.ACTION_TIMEZONE_CHANGED,
                BoardWidget.wakeAction(context),
                MonthWidget.turnAction(context),
            )) {
          widget.onReceive(context, Intent(action).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, intArrayOf(id)))
        }
      }
    }
    Robolectric.buildActivity(BoardTapActivity::class.java, Intent()).create()
    assertEquals(0, BoardStore.ticks(context).length())
  }

  @Test
  fun `a placed one is drawn again just after midnight, and the last one removed takes that with it`() {
    BoardWidget.redraw(context, BoardWidget.PLAN)
    assertNull(alarms.nextScheduledAlarm)
    widgets.createWidget(TasksWidget::class.java, R.layout.spent_board_list)
    val alarm = checkNotNull(alarms.nextScheduledAlarm) { "no alarm scheduled" }
    val at = Calendar.getInstance().apply { timeInMillis = alarm.triggerAtTime }
    assertEquals(listOf(0, 0, 5), listOf(Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND).map(at::get))
    TasksWidget().onReceive(context, shadowOf(alarm.operation).savedIntent)
    TasksWidget().onDisabled(context)
    assertNull(alarms.nextScheduledAlarm)
  }

  // The task list

  private val threeTasks =
      listOf(
          task("late", "Pay rent", day = inDays(-1)),
          task("now", "Call Anna", day = today(), at = "14:30", starred = true),
          task("next", "Water plants", day = inDays(1)),
          task("far", "Book hotel", day = inDays(9)),
          task("any", "Learn chess"),
          task("done", "Buy milk", day = today(), done = true),
      )

  @Test
  fun `the tasks with their days, how many are due, and what each tap does`() {
    write(plan(tasks = threeTasks))
    val view = draw(TasksWidget(), heightDp = 400)
    assertEquals(
        listOf(
            "To do", "2 due today",
            "Pay rent", "Yesterday",
            "Call Anna", "Today, 14:30",
            "Water plants", "Tomorrow",
            "Book hotel", "on ${inDays(9)}",
            "Learn chess",
            "Buy milk", "Today",
        ),
        textsOf(view),
    )
    assertTrue("Mark Buy milk as not done" in said(view))
    tap(view, "Open Call Anna, Today, 14:30")
    assertEquals(Uri.parse("zero://task?taskId=now"), opened())
    tap(view, "Add a task")
    assertEquals(Uri.parse("zero://task"), opened())
    view.performClick()
    assertEquals(Uri.parse("zero://tasks"), opened())
  }

  @Test
  fun `a tap on the round ticks with the app closed, and every widget with the task shows it in its place`() {
    val list = widgets.createWidget(TasksWidget::class.java, R.layout.spent_board_list)
    val schedule = widgets.createWidget(ScheduleWidget::class.java, R.layout.spent_board_list)
    for (id in listOf(list, schedule)) manager.updateAppWidgetOptions(id, size(300, 400))
    write(plan(tasks = threeTasks, items = mapOf(0 to listOf(item("Call Anna", task = "now", start = now + 60_000, end = now + 120_000)))))
    BoardWidget.redraw(context, BoardWidget.PLAN)
    tap(widgets.getViewFor(list), "Mark Call Anna as done")
    assertNull(opened())
    assertEquals("now", BoardStore.ticks(context).getJSONObject(0).getString("taskId"))
    for (id in listOf(list, schedule)) assertTrue("Mark Call Anna as not done" in said(widgets.getViewFor(id)))
    assertEquals("1 due today", textsOf(widgets.getViewFor(list))[1])
    assertEquals("Call Anna", textsOf(widgets.getViewFor(list))[4])
  }

  @Test
  fun `more tasks than room say how many besides, also those the app left out, and the lowest has only the heading`() {
    write(plan(tasks = (1..9).map { task("t$it", "Task $it") }, tasksMore = 5))
    assertEquals(listOf("To do", "Nothing due today", "Task 1", "Task 2", "12 more in Spent"), textsOf(draw(TasksWidget(), heightDp = 200)))
    assertEquals(listOf("To do", "Nothing due today"), textsOf(draw(TasksWidget(), heightDp = 60)))
    write(plan())
    assertEquals(listOf("To do", "Nothing due today", "Nothing to do. Tap + to add a task."), textsOf(draw(TasksWidget())))
  }

  // The schedule

  @Test
  fun `the days ahead with what is on them, today always, what is over not`() {
    val hour = 60 * 60_000L
    write(
        plan(
            items =
                mapOf(
                    0 to
                        listOf(
                            item("Lost and found", task = "x", start = now - 5 * hour, end = now - 4 * hour, at = "early"),
                            item("Breakfast", start = now - 3 * hour, end = now - 2 * hour, at = "over"),
                            item("Work", color = "#2F6FB3", start = now - hour, end = now + hour, at = "09:00 – 17:00"),
                            item("Call Anna", task = "now"),
                        ),
                    2 to listOf(item("Gym", color = "not a colour", start = now + 48 * hour, end = now + 49 * hour, at = "18:00 – 19:00")),
                )))
    val view = draw(ScheduleWidget(), heightDp = 400)
    val dayNumber = { by: Int -> inDays(by).takeLast(2).trimStart('0') }
    assertEquals(
        listOf(
            "The day 0",
            "Day0", dayNumber(0), "Lost and found", "early",
            "Work", "Now · 09:00 – 17:00",
            "Call Anna", "Any time",
            "Day2", dayNumber(2), "Gym", "18:00 – 19:00",
        ),
        textsOf(view),
    )
    tap(view, "Work, Now · 09:00 – 17:00")
    assertEquals(Uri.parse("zero://calendar?day=${today()}"), opened())
    tap(view, "Call Anna, Any time")
    assertEquals(Uri.parse("zero://task?taskId=now"), opened())
    tap(view, "The day 2")
    assertEquals(Uri.parse("zero://calendar?day=${inDays(2)}"), opened())
    // The lowest says what comes next.
    assertEquals(listOf("Lost and found", "early"), textsOf(draw(ScheduleWidget(), heightDp = 60)))
    assertEquals(now + hour, ScheduleRenderer.nextChange(BoardStore.plan(context), now))
  }

  @Test
  fun `an empty day says so, and a schedule from long ago asks for the app`() {
    write(plan())
    assertEquals(listOf("The day 0", "Day0", today().takeLast(2).trimStart('0'), "Nothing planned"), textsOf(draw(ScheduleWidget())))
    assertEquals(listOf("The day 0", "Nothing planned"), textsOf(draw(ScheduleWidget(), heightDp = 60)))
    assertEquals(listOf("Day 0", "Nothing planned"), textsOf(draw(ScheduleWidget(), widthDp = 150, heightDp = 60)))
    assertNull(ScheduleRenderer.nextChange(BoardStore.plan(context), now))
    write(plan(items = mapOf(1 to listOf(item("Gym", at = "18:00"), item("Read", task = "r")))))
    assertEquals(listOf("Gym", "Tomorrow, 18:00"), textsOf(draw(ScheduleWidget(), heightDp = 60)))
    write(plan().apply { put("days", getJSONArray("days").apply { remove(0) }) })
    assertEquals(listOf("Open Spent to see today"), textsOf(draw(ScheduleWidget())))
  }

  // The month

  private val month = today().take(7)

  @Test
  fun `the month in whole weeks from the day the week begins on`() {
    // 1 December 2026 is a Tuesday.
    val days = MonthRenderer.daysOf("2026-12", weekStart = 1)
    assertEquals(35, days.size)
    assertEquals(listOf(null, "2026-12-01"), days.take(2))
    assertEquals("2026-12-31", days[31])
    assertEquals(3, MonthRenderer.daysOf("2026-12", weekStart = 6).indexOf("2026-12-01"))
    // February 2027 begins on a Monday and fills four weeks.
    assertEquals(28, MonthRenderer.daysOf("2027-02", weekStart = 1).size)
  }

  @Test
  fun `points where there is little room, names where there is more, and a tap on a day opens it`() {
    write(plan(marks = mapOf("$month-15" to listOf("Dentist", "Party", "Trip", "Fourth"))))
    val small = draw(MonthWidget(), widthDp = 250, heightDp = 250)
    assertEquals("Month $month", textsOf(small).first())
    assertTrue("Dentist" !in textsOf(small))
    assertEquals(3, all(small).filterIsInstance<ImageView>().count { it.id in listOf(R.id.month_point_1, R.id.month_point_2, R.id.month_point_3) })
    val large = draw(MonthWidget(), widthDp = 300, heightDp = 400)
    assertTrue(textsOf(large).containsAll(listOf("Dentist", "Party", "Trip")))
    tap(large, "15, Dentist, Party, Trip, Fourth")
    assertEquals(Uri.parse("zero://calendar?day=$month-15"), opened())
  }

  @Test
  fun `the arrows go from month to month as far as the app wrote them, each widget on its own`() {
    write(plan())
    val ids = List(2) { widgets.createWidget(MonthWidget::class.java, R.layout.spent_month) }
    fun title(id: Int) = textsOf(widgets.getViewFor(id)).first()
    BoardWidget.redraw(context, listOf(MonthWidget()))
    tap(widgets.getViewFor(ids[0]), "The month after")
    val turn = shadowOf(app).broadcastIntents.last { it.action == MonthWidget.turnAction(context) }
    MonthWidget().onReceive(context, turn)
    val after = Days.shift("$month-01", 32).take(7)
    assertEquals(listOf("M ${after.takeLast(2)}", "M ${month.takeLast(2)}"), ids.map(::title))
    assertTrue("The month after" !in said(widgets.getViewFor(ids[0])))
    // A new day brings it back.
    MonthWidget().onReceive(context, Intent(BoardWidget.wakeAction(context)))
    assertEquals("M ${month.takeLast(2)}", title(ids[0]))
    BoardStore.setMonth(context, ids[0], "2001-01")
    assertEquals(listOf("Open Spent to see today"), textsOf(draw(MonthWidget(), id = ids[0])))
  }

  // The diary

  @Test
  fun `the diary says on which days something was written, never what`() {
    write(plan(written = listOf(today(), inDays(-2), inDays(-9))))
    val view = draw(DiaryWidget(), heightDp = 120)
    assertEquals(listOf("Diary", "You wrote today"), textsOf(view).take(2))
    assertEquals(9, textsOf(view).size)
    assertTrue("2 of the last 7 days" in said(view))
    tap(view, "Write in the diary")
    assertEquals(Uri.parse("zero://diary/write"), opened())
    write(plan())
    assertEquals(listOf("Diary", "Nothing written today yet"), textsOf(draw(DiaryWidget(), heightDp = 60)))
  }

  // The quick buttons

  @Test
  fun `as many buttons as there is room for, with a word under them where it is tall enough`() {
    write(plan())
    assertEquals(listOf("Expense"), said(draw(QuickWidget(), widthDp = 60, heightDp = 60)))
    assertEquals(emptyList<String>(), textsOf(draw(QuickWidget(), widthDp = 60, heightDp = 60)))
    assertEquals(listOf("Expense", "Timer", "Task", "Diary", "Money in"), textsOf(draw(QuickWidget(), widthDp = 300, heightDp = 90)))
    val view = draw(QuickWidget(), widthDp = 150, heightDp = 170)
    assertEquals(listOf("Expense", "Timer", "Task", "Diary"), textsOf(view))
    tap(view, "Expense")
    assertEquals(QuickAddActivity::class.java.name, shadowOf(app).nextStartedActivity.component?.className)
    tap(view, "Add a task")
    assertEquals(Uri.parse("zero://task"), opened())
    tap(view, "Write in the diary")
    assertEquals(Uri.parse("zero://diary/write"), opened())
  }

  @Test
  fun `five buttons in two rows stand three and two`() {
    write(plan())
    val rows = draw(QuickWidget(), widthDp = 250, heightDp = 200).findViewById<ViewGroup>(R.id.quick_rows)
    assertEquals(listOf(3, 2), (0 until rows.childCount).map { (rows.getChildAt(it) as ViewGroup).childCount })
  }

  @Test
  fun `a narrow list leaves its room to the names`() {
    write(plan(tasks = listOf(task("t", "Call Anna", starred = true)), items = mapOf(0 to listOf(item("Call Anna", task = "t")))))
    fun has(view: View, id: Int) = all(view).any { it.id == id }
    for (width in listOf(300, 150)) {
      assertEquals(width == 300, has(draw(TasksWidget(), width, 300), R.id.task_star))
      assertTrue(has(draw(TasksWidget(), width, 300), R.id.task_tick))
      assertEquals(width == 300, has(draw(ScheduleWidget(), width, 300), R.id.task_tick))
    }
  }

  // What is left to spend

  private fun level(view: View) = view.findViewById<ImageView>(R.id.budget_ring).drawable.level

  @Test
  fun `the ring empties as the budget goes, with today's part of it where there is room`() {
    write(budget(budgetDay(today(), "1,860 TMT", "62 TMT left for today", spent = 0.25), budgetDay(inDays(1), "1,860 TMT", "70 TMT left for today")), BoardStore.BUDGET)
    val tall = draw(BudgetWidget(), widthDp = 150, heightDp = 160)
    assertEquals(listOf("75%", "Left this month", "1,860 TMT", "62 TMT left for today"), textsOf(tall))
    assertEquals(7500, level(tall))
    assertTrue("Left this month, 1,860 TMT, 62 TMT left for today" in said(tall))
    assertEquals(listOf("75%"), textsOf(draw(BudgetWidget(), widthDp = 60, heightDp = 60)))
    assertEquals(listOf("Left this month", "1,860 TMT"), textsOf(draw(BudgetWidget(), widthDp = 120, heightDp = 50)))
    assertEquals(4, textsOf(draw(BudgetWidget(), widthDp = 250, heightDp = 70)).size)
    tall.performClick()
    assertEquals(Uri.parse("zero://money"), opened())
  }

  @Test
  fun `over the budget the ring is empty and the words say by how much`() {
    write(budget(budgetDay(today(), "40 TMT", spent = 1.0, over = true)), BoardStore.BUDGET)
    val view = draw(BudgetWidget(), widthDp = 150, heightDp = 160)
    assertEquals(listOf("0%", "Over this month's budget", "40 TMT"), textsOf(view))
    assertEquals(0, level(view))
  }

  @Test
  fun `hidden amounts give nothing away, not even how full the ring is`() {
    write(budget(hidden = true), BoardStore.BUDGET)
    val view = draw(BudgetWidget(), widthDp = 150, heightDp = 160)
    assertEquals(listOf("••••", "Left this month", "••••"), textsOf(view))
    assertEquals(listOf("Your budget is hidden"), said(view))
    assertEquals(0, level(view))
  }

  @Test
  fun `no budget, or a month the app has not seen, each says what to do`() {
    write(budget(hasBudget = false), BoardStore.BUDGET)
    assertEquals(listOf("No monthly budget yet. Tap to set one."), textsOf(draw(BudgetWidget())))
    write(budget(budgetDay("2020-01-01", "5")), BoardStore.BUDGET)
    assertEquals(listOf("Open Spent to see today"), textsOf(draw(BudgetWidget())))
  }

  @Test
  fun `words on a tile read on any colour`() {
    assertEquals(android.graphics.Color.WHITE, Look.inkOn(Look.color("#2F6FB3", 0)))
    assertTrue(android.graphics.Color.WHITE != Look.inkOn(Look.color("#F2C14E", 0)))
    assertEquals(5, Look.color("", 5))
    assertEquals(5, Look.color("blue-ish", 5))
  }
}
