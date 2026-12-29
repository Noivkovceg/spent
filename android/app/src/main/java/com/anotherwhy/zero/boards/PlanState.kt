package com.anotherwhy.zero.boards

import com.anotherwhy.zero.habits.HabitState
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** What the task list, the schedule, the month and the diary show (written by src/features/widgets/planPublish.ts). */
internal data class PlanState(
    val ready: Boolean,
    /** Late ones first, then by day, the ones done today last. */
    val tasks: List<Task>,
    /** How many there are besides. */
    val tasksMore: Int,
    /** Today when it was written and the days after it. */
    val days: List<Day>,
    val months: List<Month>,
    /** What is on a day of the month, by day. */
    val marks: Map<String, List<Mark>>,
    /** The days something was written on in the diary; never what. */
    val written: Set<String>,
    /** The days of the week, from the first. */
    val letters: List<String>,
    /** The day the week begins on: 0 for Sunday. */
    val weekStart: Int,
    val light: HabitState.Face,
    val dark: HabitState.Face,
    /** "3 due today", by how many: the app's own plurals. */
    val due: List<String>,
    val words: Map<String, String>,
) {
  data class Task(
      val id: String,
      val title: String,
      /** YYYY-MM-DD; empty for a task with no day. */
      val day: String,
      val date: String,
      /** "14:30"; empty for a task with no time. */
      val at: String,
      val starred: Boolean,
      val done: Boolean,
  ) {
    fun isLate(today: String) = !done && day.isNotEmpty() && day < today

    fun isDue(today: String) = !done && day.isNotEmpty() && day <= today
  }

  data class Day(val day: String, val weekday: String, val name: String, val short: String, val items: List<Item>)

  /** A task planned for a day, or a block of time; [task] is empty for a block. */
  data class Item(
      val task: String,
      val title: String,
      val color: String,
      /** 0 for a task with no time. */
      val start: Long,
      val end: Long,
      val at: String,
      val done: Boolean,
  )

  data class Month(val key: String, val name: String, val short: String)

  data class Mark(val title: String, val color: String, val done: Boolean)

  fun word(key: String): String = words[key].orEmpty()

  fun isDone(taskId: String): Boolean? = tasks.firstOrNull { it.id == taskId }?.done ?: items(taskId).firstOrNull()?.done

  private fun items(taskId: String) = days.flatMap { it.items }.filter { it.task == taskId }

  /** How many tasks are for [today] or were for a day before it, in words. */
  fun dueOn(today: String): String =
      tasks.count { it.isDue(today) }.let { due.getOrNull(it) ?: due.lastOrNull().orEmpty() }

  /** This state with the ticks the app has not saved yet; each task keeps its place under the finger. */
  fun after(ticks: JSONArray): PlanState {
    val ticked = HashMap<String, Boolean>()
    for (i in 0 until ticks.length()) {
      val tick = ticks.optJSONObject(i) ?: continue
      ticked[tick.optString("taskId")] = tick.optBoolean("done")
    }
    if (ticked.isEmpty()) return this
    return copy(
        tasks = tasks.map { task -> ticked[task.id]?.let { task.copy(done = it) } ?: task },
        days =
            days.map { day ->
              day.copy(items = day.items.map { item -> ticked[item.task]?.let { item.copy(done = it) } ?: item })
            },
    )
  }

  companion object {
    fun parse(json: String?): PlanState? = readState(json) { o ->
      val words = o.getJSONObject("words")
      val marks = o.getJSONObject("marks")
      PlanState(
          ready = o.getBoolean("ready"),
          tasks =
              o.getJSONArray("tasks").objects().map {
                Task(
                    it.getString("id"),
                    it.getString("title"),
                    it.getString("day"),
                    it.getString("date"),
                    it.getString("at"),
                    it.getBoolean("starred"),
                    it.getBoolean("done"),
                )
              },
          tasksMore = o.getInt("tasksMore"),
          days =
              o.getJSONArray("days").objects().map { day ->
                Day(
                    day.getString("day"),
                    day.getString("weekday"),
                    day.getString("name"),
                    day.getString("short"),
                    day.getJSONArray("items").objects().map(::item),
                )
              },
          months = o.getJSONArray("months").objects().map { Month(it.getString("key"), it.getString("name"), it.getString("short")) },
          marks =
              marks.keys().asSequence().associateWith { day ->
                marks.getJSONArray(day).objects().map {
                  Mark(it.getString("title"), it.getString("color"), it.getBoolean("done"))
                }
              },
          written = o.getJSONArray("written").strings().toSet(),
          letters = o.getJSONArray("letters").strings(),
          weekStart = o.getInt("weekStart"),
          light = HabitState.face(o.getJSONObject("light")),
          dark = HabitState.face(o.getJSONObject("dark")),
          due = words.getJSONArray("due").strings(),
          words = words.sentences(),
      )
    }

    private fun item(o: JSONObject) =
        Item(
            o.getString("task"),
            o.getString("title"),
            o.getString("color"),
            o.getLong("start"),
            o.getLong("end"),
            o.getString("at"),
            o.getBoolean("done"),
        )
  }
}

/** What is left of the month's budget and of today's part of it (written by src/features/widgets/budgetPublish.ts). */
internal data class BudgetState(
    val ready: Boolean,
    /** Amounts are hidden: there is no figure here, and nothing to tell one from. */
    val hidden: Boolean,
    val hasBudget: Boolean,
    /** Today when it was written and the days after it, to the month's end. */
    val days: List<Day>,
    val light: HabitState.Face,
    val dark: HabitState.Face,
    val words: Map<String, String>,
) {
  /** Every figure is final text; [spent] is the part of the budget that is gone, 0 to 1. */
  data class Day(
      val day: String,
      val title: String,
      val figure: String,
      val note: String,
      val spent: Double,
      val over: Boolean,
  )

  fun word(key: String): String = words[key].orEmpty()

  companion object {
    fun parse(json: String?): BudgetState? = readState(json) { o ->
      BudgetState(
          ready = o.getBoolean("ready"),
          hidden = o.getBoolean("hidden"),
          hasBudget = o.getBoolean("budget"),
          days =
              o.getJSONArray("days").objects().map {
                Day(
                    it.getString("day"),
                    it.getString("title"),
                    it.getString("figure"),
                    it.getString("note"),
                    it.getDouble("spent"),
                    it.getBoolean("over"),
                )
              },
          light = HabitState.face(o.getJSONObject("light")),
          dark = HabitState.face(o.getJSONObject("dark")),
          words = o.getJSONObject("words").sentences(),
      )
    }
  }
}

/** Reads a snapshot; null for one that is missing or not as this version of the app writes it. */
private fun <T> readState(json: String?, read: (JSONObject) -> T): T? {
  if (json == null) return null
  return try {
    read(JSONObject(json))
  } catch (e: JSONException) {
    null
  } catch (e: IllegalArgumentException) {
    null // a colour that is not one
  } catch (e: IndexOutOfBoundsException) {
    null // an empty colour: parseColor looks at its first character
  }
}

private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map(::getJSONObject)

private fun JSONArray.strings(): List<String> = (0 until length()).map(::getString)

/** The words that are one sentence each; the lists by number are read on their own. */
private fun JSONObject.sentences(): Map<String, String> =
    keys().asSequence().filter { optJSONArray(it) == null }.associateWith(::getString)
