package com.anotherwhy.zero.updates

import android.app.Application
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.Signature
import com.anotherwhy.zero.BuildConfig
import com.anotherwhy.zero.bridge.UpdatesModule
import com.facebook.react.bridge.BridgeReactContext
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The downloaded file: that it is a newer version of this very app, and that the phone's installer can read it. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30])
class UpdateFilesTest {
  private val app: Application = RuntimeEnvironment.getApplication()
  private val file = File(app.cacheDir, "updates/Spent-9.9.9.apk")
  private val ours = Signature("0a0b")

  /** The app itself is [own]; the file holds what [change] makes of a newer one. */
  @Suppress("DEPRECATION")
  private fun fits(change: PackageInfo.() -> Unit = {}): Boolean {
    shadowOf(app.packageManager)
        .setPackageArchiveInfo(
            file.path,
            PackageInfo().apply {
              packageName = app.packageName
              versionCode = Int.MAX_VALUE
              signatures = arrayOf(ours)
              change()
            })
    return UpdateFiles.fits(app, file)
  }

  @Before
  @Suppress("DEPRECATION")
  fun begin() {
    shadowOf(app.packageManager).getInternalMutablePackageInfo(app.packageName).apply {
      signatures = arrayOf(ours)
      signingInfo = null
    }
    file.parentFile?.mkdirs()
    file.writeText("apk")
  }

  @Test
  @Suppress("DEPRECATION")
  fun `only a newer version of this app, signed with its key`() {
    assertTrue(fits())
    assertFalse(fits { packageName = "com.example.other" })
    assertFalse(fits { signatures = arrayOf(Signature("0c0d")) })
    assertFalse(fits { signatures = arrayOf(ours, Signature("0c0d")) })
    assertFalse(fits { signatures = null })
    assertFalse(fits { versionCode = 0 })
  }

  @Test
  fun `a file that is no app at all`() {
    assertFalse(UpdateFiles.fits(app, File(app.cacheDir, "nothing.apk")))
  }

  @Test
  fun `a copy signed by hand is not the one on GitHub`() {
    assertFalse(UpdateFiles.isPublished(app))
    assertEquals("page", UpdatesModule(BridgeReactContext(app)).kind())
  }

  @Test
  fun `the installer gets the file by a one-time grant`() {
    // Android's file sharing looks for "/" in the paths, so on Windows it finds no file at all.
    assumeTrue(File.separatorChar == '/')
    UpdateFiles.install(app, file)
    val intent = shadowOf(app).nextStartedActivity
    assertEquals(Intent.ACTION_VIEW, intent.action)
    assertEquals("application/vnd.android.package-archive", intent.type)
    assertEquals("content://${app.packageName}.updates/updates/Spent-9.9.9.apk", intent.data.toString())
    assertTrue(intent.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
    assertEquals("apk", app.contentResolver.openInputStream(checkNotNull(intent.data))?.reader()?.readText())
  }

  @Test
  fun `old files go, the one asked for stays`() {
    val old = File(file.parentFile, "Spent-9.9.8.apk.part").apply { writeText("x") }
    UpdateFiles.keepOnly(app, "9.9.9")
    assertEquals(listOf(true, false), listOf(file, old).map { it.exists() })
    val running = UpdateFiles.whole(app, BuildConfig.VERSION_NAME).apply { writeText("x") }
    UpdateFiles.tidy(app)
    assertEquals(listOf(true, false), listOf(file, running).map { it.exists() })
  }
}
