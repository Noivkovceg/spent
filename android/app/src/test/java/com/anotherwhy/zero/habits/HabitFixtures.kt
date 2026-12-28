package com.anotherwhy.zero.habits

import org.json.JSONArray
import org.json.JSONObject

/** Snapshots shaped as the app writes them (src/features/widgets/habitPublish.ts), with made-up habits. */
internal object HabitFixtures {
  private const val DAY = 24 * 60 * 60_000L

  /** The English words the app sends (src/i18n/locales/en.json). */
  private val WORDS =
      mapOf(
          "title" to "Habits",
          "empty" to "Nothing to do today",
          "openToSee" to "Open Spent to see today",
          "more" to "{n} more",
          "tick" to "Mark {t} as done",
          "untick" to "Mark {t} as not done",
          "open" to "Open {t}",
      )

  fun today(): String = HabitState.dayOf(System.currentTimeMillis())

  fun habit(id: String, title: String, done: Boolean = false, over: Boolean = false, number: String = ""): JSONObject =
      JSONObject().put("id", id).put("title", title).put("done", done).put("over", over).put("number", number)

  /** The same habits on [day] and the day after it. */
  fun snapshot(vararg habits: JSONObject, day: String = today()): JSONObject {
    val tomorrow = HabitState.dayOf(System.currentTimeMillis() + DAY)
    return JSONObject()
        .put("days", JSONArray().put(day(day, habits.toList())).put(day(tomorrow, habits.toList())))
        .put("light", face("#1F6F5B", "#2C8069", "#CDE7DF", "#F2C14E"))
        .put("dark", face("#164F41", "#205F50", "#A9CFC4", "#F2C14E"))
        .put(
            "words",
            JSONObject().also { words ->
              WORDS.forEach { (key, word) -> words.put(key, word) }
              words.put("left", JSONArray().put("All done").also { list -> habits.indices.forEach { list.put("${it + 1} left today") } })
            })
  }

  private fun day(day: String, habits: List<JSONObject>): JSONObject =
      JSONObject().put("day", day).put("habits", JSONArray().also { list -> habits.forEach { list.put(it) } })

  private fun face(card: String, raise: String, quiet: String, mark: String): JSONObject =
      JSONObject().put("card", card).put("raise", raise).put("quiet", quiet).put("mark", mark)

  /** The queued presses, first to last. */
  fun JSONArray.all(): List<JSONObject> = (0 until length()).map(::getJSONObject)
}
