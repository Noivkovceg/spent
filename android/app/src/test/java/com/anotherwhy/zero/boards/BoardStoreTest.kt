package com.anotherwhy.zero.boards

import android.content.Context
import com.anotherwhy.zero.boards.BoardFixtures.budget
import com.anotherwhy.zero.boards.BoardFixtures.item
import com.anotherwhy.zero.boards.BoardFixtures.plan
import com.anotherwhy.zero.boards.BoardFixtures.task
import com.anotherwhy.zero.bridge.BoardsModule
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.bridge.JavaOnlyArray
import org.json.JSONArray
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

/**
 * What the widgets about plans and the budget keep outside the app: the last snapshots, the tasks ticked
 * since, which wait until the app has saved each one, and what each placed widget was set to.
 */
@RunWith(RobolectricTestRunner::class)
class BoardStoreTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  private fun queued(): List<JSONObject> = BoardStore.ticks(context).let { list -> (0 until list.length()).map(list::getJSONObject) }

  private fun write(json: JSONObject, part: String = BoardStore.PLAN) = BoardStore.write(context, part, json.toString())

  @Test
  fun `before the app writes, and with a snapshot that cannot be read, there is no state`() {
    assertNull(BoardStore.plan(context))
    assertNull(BoardStore.budget(context))
    val broken = listOf(JSONObject(), plan().put("light", JSONObject()), plan().put("days", 1), plan().put("dark", JSONObject(plan().getJSONObject("dark").toString()).put("card", "")))
    for (json in broken) {
      write(json)
      assertNull(BoardStore.plan(context))
    }
    write(JSONObject().put("ready", true), BoardStore.BUDGET)
    assertNull(BoardStore.budget(context))
    write(budget(), BoardStore.BUDGET)
    assertNotNull(BoardStore.budget(context))
  }

  @Test
  fun `a tick shows at once in the list and on its day, and is queued with the fields the app reads`() {
    write(plan(tasks = listOf(task("a", "Read"), task("b", "Walk")), items = mapOf(0 to listOf(item("Read", task = "a")))))
    BoardStore.tick(context, "a", done = true, at = 1234)
    val state = checkNotNull(BoardStore.plan(context))
    assertEquals(listOf("Read" to true, "Walk" to false), state.tasks.map { it.title to it.done })
    assertEquals(true, state.days[0].items.single().done)
    val tick = queued().single()
    assertTrue(Regex("[0-9a-f]{24}").matches(tick.getString("id")))
    assertEquals(listOf("a", true, 1234), listOf("taskId", "done", "at").map(tick::get))
  }

  @Test
  fun `a second tap asking for the same is no second tick, and nothing without a task is one`() {
    write(plan(tasks = listOf(task("a", "Read"))))
    BoardStore.tick(context, "a", done = false, at = 1)
    BoardStore.tick(context, "", done = true, at = 1)
    assertEquals(0, queued().size)
    BoardStore.tick(context, "a", done = true, at = 1)
    BoardStore.tick(context, "a", done = true, at = 2)
    BoardStore.tick(context, "a", done = false, at = 3)
    assertEquals(listOf(true, false), queued().map { it.getBoolean("done") })
    assertEquals(false, BoardStore.plan(context)?.tasks?.single()?.done)
  }

  @Test
  fun `the queue has an end`() {
    write(plan(tasks = listOf(task("a", "Read"))))
    repeat(510) { BoardStore.tick(context, "a", done = it % 2 == 0, at = 1) }
    assertEquals(500, queued().size)
  }

  @Test
  fun `the app reads and removes them, and the snapshot after that is drawn even when it is unchanged`() {
    val module = BoardsModule(BridgeReactContext(context))
    val json = plan(tasks = listOf(task("a", "Read"), task("b", "Walk"))).toString()
    module.write(BoardStore.PLAN, json)
    assertFalse(BoardStore.write(context, BoardStore.PLAN, json))
    BoardStore.tick(context, "a", done = true, at = 1)
    BoardStore.tick(context, "b", done = true, at = 1)
    val first = JSONArray(module.readTicks()).getJSONObject(0).getString("id")
    module.removeTicks(JavaOnlyArray.of("unknown"))
    assertFalse(BoardStore.write(context, BoardStore.PLAN, json))
    module.removeTicks(JavaOnlyArray.of(first))
    assertEquals(listOf("b"), queued().map { it.getString("taskId") })
    assertTrue(BoardStore.write(context, BoardStore.PLAN, json))
    module.write(BoardStore.BUDGET, budget().toString())
    assertNotNull(BoardStore.budget(context))
  }

  @Test
  fun `a queue that cannot be read is empty`() {
    context.getSharedPreferences("spent_boards", Context.MODE_PRIVATE).edit().putString("ticks", "{").commit()
    assertEquals(0, queued().size)
  }

  @Test
  fun `each placed widget has its own month and habit, until it is removed`() {
    BoardStore.setMonth(context, 1, "2026-12")
    BoardStore.setHabit(context, 2, "h1")
    assertEquals(listOf("2026-12", null), listOf(1, 2).map { BoardStore.month(context, it) })
    assertEquals(listOf(null, "h1"), listOf(1, 2).map { BoardStore.habit(context, it) })
    MonthWidget().onDeleted(context, intArrayOf(1))
    HabitOneWidget().onDeleted(context, intArrayOf(2))
    assertNull(BoardStore.month(context, 1))
    assertNull(BoardStore.habit(context, 2))
  }

  @Test
  fun `days are counted without a time zone`() {
    assertEquals("2027-01-01", Days.shift("2026-12-31", 1))
    assertEquals("2028-02-29", Days.shift("2028-03-01", -1))
    assertEquals(0, Days.weekday("2026-11-29"))
    assertEquals(listOf(28, 29, 31), listOf("2027-02", "2028-02", "2026-12").map(Days::daysIn))
  }
}
