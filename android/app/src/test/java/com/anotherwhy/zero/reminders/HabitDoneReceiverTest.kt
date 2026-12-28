package com.anotherwhy.zero.reminders

import android.app.Application
import android.app.NotificationManager
import android.content.Intent
import com.anotherwhy.zero.habits.HabitStore
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** "Done" under a habit's reminder: it ticks the reminder's day without the app, and puts the reminder away. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class HabitDoneReceiverTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val notifications = shadowOf(app.getSystemService(NotificationManager::class.java))
  private val later = System.currentTimeMillis() + 3_600_000
  private val habit = Reminder.HabitDay("h1", "2026-11-06", "Done")
  private val reading =
      Reminder("habit:h1:2026-11-06", "Read", "Did you read?", later, link = "zero://habit?habitId=h1", habit = habit)

  @Before
  fun allow() = shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)

  private fun fire(reminder: Reminder) {
    Reminders.replaceAll(app, listOf(reminder))
    ReminderReceiver().onReceive(app, Intent().putExtra(Reminders.EXTRA_ID, reminder.id))
  }

  @Test
  fun `the button and what it ticks are kept with the reminder; a habit half said is not one`() {
    val json = reading.toJson()
    assertEquals(reading, Reminder.fromJson(json))
    assertNull(Reminder.fromJson(reading.copy(habit = null).toJson())?.habit)
    json.getJSONObject("habit").remove("day")
    assertNull(Reminder.fromJson(json))
  }

  @Test
  fun `Done ticks its day once and the notification goes`() {
    fire(reading)
    val action = notifications.allNotifications.single().actions.single()
    assertEquals("Done", action.title.toString())
    val pressed = shadowOf(action.actionIntent).savedIntent
    assertEquals(HabitDoneReceiver::class.java.name, pressed.component?.className)
    HabitDoneReceiver().onReceive(app, pressed)
    HabitDoneReceiver().onReceive(app, pressed)
    assertTrue(notifications.allNotifications.isEmpty())
    assertTrue(HabitStore.isDone(app, "h1", "2026-11-06"))
    assertEquals(1, HabitStore.actions(app).length())
  }

  @Test
  fun `other reminders have no button`() {
    fire(Reminder("a", "Rent", "Due tomorrow", later))
    assertNull(notifications.allNotifications.single().actions)
  }

  @Test
  fun `a habit ticked on the home screen since it was planned is not asked about`() {
    HabitStore.queue(app, "h1", "2026-11-06", done = true)
    fire(reading)
    assertTrue(notifications.allNotifications.isEmpty())
    assertTrue(Reminders.stored(app).isEmpty())
  }

  @Test
  fun `a press that names no habit does nothing`() {
    HabitDoneReceiver().onReceive(app, Intent())
    assertEquals(0, HabitStore.actions(app).length())
  }
}
