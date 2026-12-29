package com.anotherwhy.zero.boards

import android.app.AppOpsManager
import android.appwidget.AppWidgetManager
import android.content.Context
import android.os.Bundle
import android.os.Process
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
import com.anotherwhy.zero.boards.BoardFixtures.plan
import com.anotherwhy.zero.timer.TimerFixtures
import com.anotherwhy.zero.timer.TimerState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Today's screen time on the home screen, from the phone's own log. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class ScreenRendererTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private val minute = 60_000L

  private fun draw(today: ScreenToday?, heightDp: Int = 300): List<String> {
    val size =
        Bundle().apply {
          putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 200)
          putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp)
        }
    val timer = TimerState.parse(TimerFixtures.snapshot().toString())
    val state = PlanState.parse(plan().toString())
    return textsOf(ScreenRenderer.build(context, size, state, timer, today).apply(context, FrameLayout(context)))
  }

  private fun textsOf(view: View): List<String> =
      when {
        view.visibility != View.VISIBLE -> emptyList()
        view is TextView -> listOf(view.text.toString())
        view is ViewGroup -> (0 until view.childCount).flatMap { textsOf(view.getChildAt(it)) }
        else -> emptyList()
      }

  @Test
  fun `the day added up from the log, the app used longest first`() {
    val log =
        """{"first":1,"apps":[{"id":"a","name":"Mail"},{"id":"b","name":"Maps"},{"id":"c","name":""},{"id":"d","name":"Clock"}],
           "stretches":[[0,0,${120 * minute}],[1,${120 * minute},${200 * minute}],[0,${200 * minute},${210 * minute}],
                        [2,${210 * minute},${215 * minute}],[3,${215 * minute},${215 * minute + 9}]],"unlocks":[5,6,7]}"""
    // What was in front before the day began counts from its beginning.
    val today = ScreenToday.parse(log, start = 60 * minute)
    assertEquals(155 * minute + 9, today.ms)
    assertEquals(3, today.unlocks)
    assertEquals(listOf("Mail" to 70 * minute, "Maps" to 80 * minute).sortedByDescending { it.second }, today.apps.map { it.name to it.ms })
  }

  @Test
  fun `the total, how often it was unlocked, and as many apps as there is room for`() {
    val today = ScreenToday(165 * minute, 31, listOf(ScreenToday.App("Maps", 80 * minute), ScreenToday.App("Mail", 70 * minute)))
    assertEquals(listOf("Screen time today", "2 h 45 min", "Unlocked: 31", "Maps", "1 h 20 min", "Mail", "1 h 10 min"), draw(today))
    assertEquals(listOf("Screen time today", "2 h 45 min", "Unlocked: 31", "Maps", "1 h 20 min"), draw(today, heightDp = 120))
    assertEquals(listOf("Screen time today", "2 h 45 min"), draw(today, heightDp = 60))
    assertEquals(listOf("Screen time today", "0 min"), draw(ScreenToday(0, 0, emptyList())))
  }

  @Test
  fun `until the user has allowed it, nothing is read and it says how`() {
    val ops = shadowOf(context.getSystemService(AppOpsManager::class.java))
    fun answer(mode: Int) = ops.setMode(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName, mode)
    answer(AppOpsManager.MODE_IGNORED)
    assertNull(ScreenToday.read(context, System.currentTimeMillis()))
    assertEquals(listOf("Tap to let Spent read your screen time."), draw(null))
    answer(AppOpsManager.MODE_ALLOWED)
    assertNotNull(ScreenToday.read(context, System.currentTimeMillis()))
  }
}
