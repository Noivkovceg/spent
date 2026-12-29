package com.anotherwhy.zero.bridge

import android.app.Activity
import android.app.KeyguardManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import androidx.annotation.RequiresApi
import com.anotherwhy.zero.AppWindow
import com.anotherwhy.zero.MainActivity
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil

/**
 * NativeAppLock (Spent): asks for the phone's own lock and says how it went (src/data/appLock.ts decides
 * what follows). The system draws the question and checks the answer: the app never sees a PIN, a pattern
 * or a finger. Android 10 and later show one sheet for all of them (BiometricPrompt); before that, and
 * when the sheet fails, the phone's own page for the PIN, pattern or password comes up.
 */
class AppLockModule(context: ReactApplicationContext) : NativeAppLockSpec(context), ActivityEventListener {
  private companion object {
    const val CONFIRM = 0x7a63
    const val PASSED = "passed"
    const val DISMISSED = "dismissed"
    const val NO_SCREEN_LOCK = "noScreenLock"
    const val FAILED = "failed"
  }

  /** The question that is up. Only touched on the UI thread. */
  private var asking: Promise? = null

  init {
    context.addActivityEventListener(this)
  }

  override fun invalidate() {
    reactApplicationContext.removeActivityEventListener(this)
    super.invalidate()
  }

  override fun setSecure(on: Boolean) {
    AppWindow.setSecure(reactApplicationContext, on)
    UiThreadUtil.runOnUiThread { reactApplicationContext.currentActivity?.let { AppWindow.applySecure(it) } }
  }

  override fun takeAwayMs(): Double = AppWindow.takeAwayMs().toDouble()

  override fun ask(title: String, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      answer(DISMISSED) // one question at a time: the newest
      asking = promise
      // Only over the app's own window, never over the quick-add sheet.
      val activity = reactApplicationContext.currentActivity as? MainActivity
      val keyguard = activity?.getSystemService(KeyguardManager::class.java)
      if (activity == null || keyguard == null) {
        answer(DISMISSED)
      } else if (!keyguard.isDeviceSecure) {
        answer(NO_SCREEN_LOCK)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        showSheet(activity, keyguard, title)
      } else {
        showPage(activity, keyguard, title)
      }
    }
  }

  private fun answer(how: String) {
    val waiting = asking ?: return
    asking = null
    AppWindow.startCountingAgain()
    waiting.resolve(how)
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun showSheet(activity: Activity, keyguard: KeyguardManager, title: String) {
    val question = asking
    val builder = BiometricPrompt.Builder(activity).setTitle(title)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      builder.setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK or Authenticators.DEVICE_CREDENTIAL)
    } else {
      @Suppress("DEPRECATION")
      builder.setDeviceCredentialAllowed(true)
    }
    val callback =
        object : BiometricPrompt.AuthenticationCallback() {
          override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
            if (asking === question) answer(PASSED)
          }

          override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
            if (asking !== question) return
            when (errorCode) {
              BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED,
              BiometricPrompt.BIOMETRIC_ERROR_CANCELED,
              BiometricPrompt.BIOMETRIC_ERROR_TIMEOUT -> answer(DISMISSED)
              else -> showPage(activity, keyguard, title)
            }
          }
        }
    try {
      builder.build().authenticate(CancellationSignal(), activity.mainExecutor, callback)
    } catch (e: RuntimeException) {
      showPage(activity, keyguard, title) // a phone whose sheet is broken still has its own page
    }
  }

  private fun showPage(activity: Activity, keyguard: KeyguardManager, title: String) {
    @Suppress("DEPRECATION")
    val page: Intent? = keyguard.createConfirmDeviceCredentialIntent(title, null)
    if (page == null) {
      answer(NO_SCREEN_LOCK)
      return
    }
    try {
      activity.startActivityForResult(page, CONFIRM)
    } catch (e: ActivityNotFoundException) {
      answer(FAILED)
    }
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode == CONFIRM) answer(if (resultCode == Activity.RESULT_OK) PASSED else DISMISSED)
  }

  override fun onNewIntent(intent: Intent) = Unit
}
