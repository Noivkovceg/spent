package com.anotherwhy.zero

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import com.anotherwhy.zero.widget.WidgetRenderer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * The app's icon in the accent colour (Spent), before Android 13 and from it on (the change-over has a call
 * of its own there): there is always exactly one on the home screen, and it opens the app.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30, 34])
class AppIconTest {
  private val context: Context = RuntimeEnvironment.getApplication()

  /** What a home screen finds of this app. */
  private fun onHomeScreen(): List<String> =
      context.packageManager
          .queryIntentActivities(
              Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(context.packageName), 0)
          .map { it.activityInfo.name }

  @Test
  fun `a fresh install is green, under the name the icon always had`() {
    AppIcon.wear(context)
    assertEquals(AppIcon.Face.GREEN, AppIcon.worn(context))
    assertEquals(listOf("com.anotherwhy.zero.MainActivity"), onHomeScreen())
  }

  @Test
  fun `every accent takes the place of the one before, and back`() {
    for (face in AppIcon.Face.entries + AppIcon.Face.GREEN) {
      AppIcon.choose(context, face.name.lowercase())
      AppIcon.wear(context)
      assertEquals(face, AppIcon.worn(context))
      assertEquals(listOf(face.component(context).className), onHomeScreen())
      assertNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
    }
  }

  @Test
  fun `the icon waits until the app is out of sight`() {
    assertTrue(AppIcon.choose(context, "pink"))
    assertEquals(AppIcon.Face.GREEN, AppIcon.worn(context))
    assertFalse("the same colour again is no change", AppIcon.choose(context, "pink"))
  }

  @Test
  fun `a colour this version does not know is green`() {
    AppIcon.choose(context, "pink")
    AppIcon.choose(context, "mauve")
    assertEquals(AppIcon.Face.GREEN, AppIcon.chosen(context))
  }

  @Test
  fun `the change-over leaves the app running`() {
    AppIcon.choose(context, "blue")
    AppIcon.wear(context)
    assertEquals(
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        context.packageManager.getComponentEnabledSetting(AppIcon.Face.GREEN.component(context)))
    // The activity itself is never switched off: the widgets, the timer and reminders open it by name.
    assertEquals(
        PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
        context.packageManager.getComponentEnabledSetting(
            android.content.ComponentName(context, AppActivity::class.java)))
  }

  @Test
  fun `the money widget's mark is in the accent colour`() {
    AppIcon.choose(context, "copper")
    val drawn: View = WidgetRenderer.setup(context).apply(context, FrameLayout(context))
    val logo = drawn.findViewById<ImageView>(R.id.widget_logo)
    assertEquals(
        android.graphics.PorterDuffColorFilter(AppIcon.color(context), android.graphics.PorterDuff.Mode.SRC_ATOP),
        logo.colorFilter)
  }
}
