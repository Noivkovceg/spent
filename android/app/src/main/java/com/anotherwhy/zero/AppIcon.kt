package com.anotherwhy.zero

import android.app.Activity
import android.app.ActivityManager
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.annotation.ColorRes
import androidx.annotation.DrawableRes
import androidx.core.content.ContextCompat
import com.anotherwhy.zero.quickadd.LauncherShortcuts

/**
 * The app's mark outside the app, in the accent colour picked in it (Spent): the icon on the home screen,
 * the money widget's mark and a reminder's.
 *
 * Android fixes an app's icon when it is installed. What can change is which of several names the app has
 * on the home screen: the manifest gives one `activity-alias` to each accent, all for AppActivity, and
 * exactly one is on. They are changed over when the app goes out of sight, not at each tap in the colour
 * picker, because the home screen draws its icons again every time.
 */
internal object AppIcon {
  private const val TAG = "AppIcon"
  private const val FILE = "app_icon"
  private const val KEY_ACCENT = "accent"

  /** In src/ui/accents.ts's names and order; the first is the one the manifest switches on. */
  internal enum class Face(private val alias: String, @param:ColorRes val color: Int, @param:DrawableRes val icon: Int) {
    GREEN("MainActivity", R.color.accent_green, R.mipmap.ic_launcher),
    TEAL("icon.Teal", R.color.accent_teal, R.mipmap.ic_launcher_teal),
    BLUE("icon.Blue", R.color.accent_blue, R.mipmap.ic_launcher_blue),
    INDIGO("icon.Indigo", R.color.accent_indigo, R.mipmap.ic_launcher_indigo),
    VIOLET("icon.Violet", R.color.accent_violet, R.mipmap.ic_launcher_violet),
    PINK("icon.Pink", R.color.accent_pink, R.mipmap.ic_launcher_pink),
    COPPER("icon.Copper", R.color.accent_copper, R.mipmap.ic_launcher_copper),
    GRAPHITE("icon.Graphite", R.color.accent_graphite, R.mipmap.ic_launcher_graphite);

    /**
     * By the code's own package: the QA build has another application id, not other class names. AppActivity
     * says which, because the manifest names it: any other class may be renamed when the build is shrunk.
     */
    fun component(context: Context): ComponentName =
        ComponentName(context.packageName, "${AppActivity::class.java.name.substringBeforeLast('.')}.$alias")
  }

  private fun prefs(context: Context): SharedPreferences =
      context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** The accent picked in the app; green until the app has said. */
  fun chosen(context: Context): Face {
    val name = prefs(context).getString(KEY_ACCENT, null)
    return Face.entries.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: Face.GREEN
  }

  /** Remembers the accent. True when it is another than before. */
  fun choose(context: Context, accent: String): Boolean {
    val before = chosen(context)
    prefs(context).edit().putString(KEY_ACCENT, accent).apply()
    return chosen(context) != before
  }

  /** The accent as a colour, light or dark with the phone. */
  fun color(context: Context): Int = ContextCompat.getColor(context, chosen(context).color)

  private fun isOn(context: Context, face: Face): Boolean =
      when (context.packageManager.getComponentEnabledSetting(face.component(context))) {
        PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> face == Face.GREEN // as the manifest has it
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
        else -> false
      }

  /** The one that is on the home screen now. */
  fun worn(context: Context): Face = Face.entries.firstOrNull { isOn(context, it) } ?: Face.GREEN

  /** Puts the chosen accent on the home screen. The app keeps running. */
  fun wear(context: Context) {
    val app = context.applicationContext
    val chosen = chosen(app)
    // The new one first, so the app is never without a name of its own.
    val changes = Face.entries.filter { isOn(app, it) != (it == chosen) }.sortedByDescending { it == chosen }
    if (changes.isEmpty()) return
    val packages = app.packageManager
    val stateOf = { face: Face ->
      if (face == chosen) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
      else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        // All at once: the home screen hears of one change and keeps the icon where it is.
        packages.setComponentEnabledSettings(
            changes.map {
              PackageManager.ComponentEnabledSetting(it.component(app), stateOf(it), PackageManager.DONT_KILL_APP)
            })
      } else {
        changes.forEach {
          packages.setComponentEnabledSetting(it.component(app), stateOf(it), PackageManager.DONT_KILL_APP)
        }
      }
      // What a long press on the icon offers belongs to the name it was given under.
      LauncherShortcuts.refresh(app)
    } catch (e: RuntimeException) {
      Log.w(TAG, "the icon keeps its colour until the next time", e)
    }
  }

  /** The same icon over the app's picture in the recent apps, where Android lets an app say it. */
  fun showInRecents(activity: Activity) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      activity.setTaskDescription(ActivityManager.TaskDescription.Builder().setIcon(chosen(activity).icon).build())
    }
  }
}
