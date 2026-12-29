package com.anotherwhy.zero.boards

import com.anotherwhy.zero.habits.HabitState
import org.json.JSONArray
import org.json.JSONObject

/** Snapshots shaped as the app writes them (src/features/widgets/planPublish.ts and budgetPublish.ts), with made-up plans. */
internal object BoardFixtures {
  /** The English words the app sends (src/i18n/locales/en.json). */
  private val WORDS =
      mapOf(
          "tasks" to "To do",
          "noTasks" to "Nothing to do. Tap + to add a task.",
          "more" to "{n} more in Spent",
          "add" to "Add a task",
          "tick" to "Mark {t} as done",
          "untick" to "Mark {t} as not done",
          "open" to "Open {t}",
          "today" to "Today",
          "tomorrow" to "Tomorrow",
          "yesterday" to "Yesterday",
          "dayAt" to "{d}, {t}",
          "anyTime" to "Any time",
          "now" to "Now",
          "nothingPlanned" to "Nothing planned",
          "openToSee" to "Open Spent to see today",
          "monthBefore" to "The month before",
          "monthAfter" to "The month after",
          "diary" to "Diary",
          "write" to "Write in the diary",
          "wrote" to "You wrote today",
          "notYet" to "Nothing written today yet",
          "daysWritten" to "{n} of the last 7 days",
          "quickExpense" to "Expense",
          "quickIncome" to "Money in",
          "quickTask" to "Task",
          "quickTimer" to "Timer",
          "screen" to "Screen time today",
          "unlocks" to "Unlocked: {n}",
          "screenAsk" to "Tap to let Spent read your screen time.",
      )

  fun today(): String = HabitState.dayOf(System.currentTimeMillis())

  fun inDays(by: Int): String = Days.shift(today(), by)

  fun task(
      id: String,
      title: String,
      day: String = "",
      at: String = "",
      done: Boolean = false,
      starred: Boolean = false,
  ): JSONObject =
      JSONObject()
          .put("id", id)
          .put("title", title)
          .put("day", day)
          .put("date", if (day.isEmpty()) "" else "on $day")
          .put("at", at)
          .put("starred", starred)
          .put("done", done)

  fun item(
      title: String,
      task: String = "",
      color: String = "",
      start: Long = 0,
      end: Long = 0,
      at: String = "",
      done: Boolean = false,
  ): JSONObject =
      JSONObject()
          .put("task", task)
          .put("title", title)
          .put("color", color)
          .put("start", start)
          .put("end", end)
          .put("at", at)
          .put("done", done)

  /** What is planned, by how many days from today; as the app writes them, every day is there. */
  fun plan(
      tasks: List<JSONObject> = emptyList(),
      items: Map<Int, List<JSONObject>> = emptyMap(),
      marks: Map<String, List<String>> = emptyMap(),
      written: List<String> = emptyList(),
      tasksMore: Int = 0,
      ready: Boolean = true,
  ): JSONObject {
    val month = today().take(7)
    val months = listOf(Days.shift("$month-01", -1).take(7), month, Days.shift("$month-01", 32).take(7))
    return JSONObject()
        .put("ready", ready)
        .put("tasks", JSONArray(tasks))
        .put("tasksMore", tasksMore)
        .put(
            "days",
            JSONArray(
                (0..13).map { by ->
                  JSONObject()
                      .put("day", inDays(by))
                      .put("weekday", "Day$by")
                      .put("name", "The day $by")
                      .put("short", "Day $by")
                      .put("items", JSONArray(items[by].orEmpty()))
                }),
        )
        .put("months", JSONArray(months.map { JSONObject().put("key", it).put("name", "Month $it").put("short", "M ${it.takeLast(2)}") }))
        .put(
            "marks",
            JSONObject().also { all ->
              marks.forEach { (day, titles) ->
                all.put(day, JSONArray(titles.map { JSONObject().put("title", it).put("color", "#2F6FB3").put("done", false) }))
              }
            },
        )
        .put("written", JSONArray(written))
        .put("letters", JSONArray(listOf("M", "T", "W", "T", "F", "S", "S")))
        .put("weekStart", 1)
        .faces()
        .put(
            "words",
            JSONObject().also { words ->
              WORDS.forEach { (key, word) -> words.put(key, word) }
              words.put("due", JSONArray(listOf("Nothing due today") + tasks.indices.map { "${it + 1} due today" }))
            },
        )
  }

  fun budgetDay(day: String, left: String, note: String = "", spent: Double = 0.5, over: Boolean = false): JSONObject =
      JSONObject()
          .put("day", day)
          .put("title", if (over) "Over this month's budget" else "Left this month")
          .put("figure", left)
          .put("note", note)
          .put("spent", spent)
          .put("over", over)

  fun budget(vararg days: JSONObject, hidden: Boolean = false, hasBudget: Boolean = true): JSONObject =
      JSONObject()
          .put("ready", true)
          .put("hidden", hidden)
          .put("budget", hasBudget)
          .put("days", JSONArray(days.toList()))
          .faces()
          .put(
              "words",
              JSONObject()
                  .put("left", "Left this month")
                  .put("mask", "••••")
                  .put("hidden", "Your budget is hidden")
                  .put("noBudget", "No monthly budget yet. Tap to set one.")
                  .put("openToSee", "Open Spent to see today"),
          )

  private fun JSONObject.faces(): JSONObject =
      put("light", face("#1F6F5B", "#2C8069", "#CDE7DF", "#F2C14E")).put("dark", face("#164F41", "#205F50", "#A9CFC4", "#F2C14E"))

  private fun face(card: String, raise: String, quiet: String, mark: String): JSONObject =
      JSONObject().put("card", card).put("raise", raise).put("quiet", quiet).put("mark", mark)
}
