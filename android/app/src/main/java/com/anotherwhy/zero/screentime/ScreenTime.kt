package com.anotherwhy.zero.screentime

import android.Manifest
import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.util.Base64
import java.io.ByteArrayOutputStream
import org.json.JSONArray
import org.json.JSONObject

/**
 * Screen time (Spent): Android's own log of which app was in front, the one Digital Wellbeing reads too.
 * It says which app and when, never what was in it. The user allows it on the phone's "Usage access" page;
 * no dialog can. Nothing leaves the phone: the app has no internet permission.
 */
object ScreenTime {
  /** The log is read from this long before the day asked for, to know what was in front as it began. */
  private const val RUN_UP_MS = 48L * 60 * 60 * 1000
  private const val ICON_PX = 96

  /** The phone itself, not something the user opened. */
  private val NOT_APPS = setOf("android", "com.android.systemui")

  // The call that replaces both only came with a later Android than most phones have.
  @Suppress("DEPRECATION")
  fun allowed(context: Context): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
          ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
    return if (mode == AppOpsManager.MODE_DEFAULT) {
      context.checkCallingOrSelfPermission(Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED
    } else {
      mode == AppOpsManager.MODE_ALLOWED
    }
  }

  /** Opens Spent's own line on the "Usage access" page; phones that know only the whole list open that. */
  fun openAccess(context: Context) {
    val page = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(Intent(page).setData(Uri.fromParts("package", context.packageName, null)))
    } catch (e: ActivityNotFoundException) {
      context.startActivity(page)
    }
  }

  /**
   * The use since `from`, as `{first, apps: [{id, name}], stretches: [[app, start, end]], unlocks: [ms]}`.
   * `first` is the oldest thing the log still knows, 0 when it knows nothing: Android keeps about a week.
   */
  fun read(context: Context, from: Long, now: Long): String {
    val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
    val log = manager?.queryEvents(from - RUN_UP_MS, now)
    var first = 0L
    val events = sequence {
      val event = UsageEvents.Event()
      while (log != null && log.getNextEvent(event)) {
        if (first == 0L) first = event.timeStamp
        yield(ScreenEvent(event.eventType, event.packageName.orEmpty(), event.className, event.timeStamp))
      }
    }
    val use = ScreenFold.fold(events, now)
    val left = NOT_APPS + homeScreens(context)
    val stretches = use.stretches.filter { it.end > from && it.app !in left }
    val ids = stretches.map { it.app }.distinct()
    val indexOf = ids.withIndex().associate { (index, id) -> id to index }
    return JSONObject()
        .put("first", first)
        .put("apps", JSONArray(ids.map { JSONObject().put("id", it).put("name", nameOf(context, it)) }))
        .put("stretches", JSONArray(stretches.map { JSONArray(listOf(indexOf[it.app], it.start, it.end)) }))
        .put("unlocks", JSONArray(use.unlocks.filter { it > from }))
        .toString()
  }

  /** The apps' own icons as base64 PNG, by app; one that is gone is left out. */
  fun icons(context: Context, ids: JSONArray): String {
    val icons = JSONObject()
    for (i in 0 until ids.length()) {
      val id = ids.getString(i)
      try {
        icons.put(id, pngOf(context, id))
      } catch (e: PackageManager.NameNotFoundException) {
        continue
      }
    }
    return icons.toString()
  }

  private fun pngOf(context: Context, id: String): String {
    val icon = context.packageManager.getApplicationIcon(id)
    val bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888)
    icon.setBounds(0, 0, ICON_PX, ICON_PX)
    icon.draw(Canvas(bitmap))
    val bytes = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)
    bitmap.recycle()
    return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
  }

  /** The name under its icon; '' for one that is gone, or that Android does not let other apps see. */
  private fun nameOf(context: Context, id: String): String =
      try {
        val packages = context.packageManager
        packages.getApplicationLabel(packages.getApplicationInfo(id, 0)).toString()
      } catch (e: PackageManager.NameNotFoundException) {
        ""
      }

  /** Looking at the home screen is no app. */
  private fun homeScreens(context: Context): Set<String> =
      context.packageManager
          .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)
          .mapNotNull { it.activityInfo?.packageName }
          // The phone's settings answer for a home screen while none is chosen; they are an app.
          .filter { it != "com.android.settings" }
          .toSet()
}
