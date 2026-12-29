package com.anotherwhy.zero.bridge

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/**
 * The app's own Turbo Modules, created lazily: the widget bridge (both
 * platforms have one), the quick-add window, the timer widget, the habits
 * widget, the stats widgets, the widgets about plans and the budget, the app lock and the app's icon (Android only), the store (3.0:
 * `BillingModule` is one class per flavour, Google Play in `play` and "no
 * store" in `foss`), reminders (3.0, P9), the encrypted backup (3.0, P10), PDF reports (3.0, P12), screen time,
 * the diary's pictures and updates from GitHub (Android only; `UpdatesModule` too is one class per flavour). The iOS-only
 * NativePendingEntries has no Android module, so JS gets null for it here.
 */
class ZeroBridgePackage : BaseReactPackage() {

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      when (name) {
        NativeWidgetBridgeSpec.NAME -> WidgetBridgeModule(reactContext)
        NativeQuickAddWindowSpec.NAME -> QuickAddWindowModule(reactContext)
        NativeTimerWidgetSpec.NAME -> TimerWidgetModule(reactContext)
        NativeHabitWidgetSpec.NAME -> HabitWidgetModule(reactContext)
        NativeStatsWidgetSpec.NAME -> StatsWidgetModule(reactContext)
        NativeBoardsSpec.NAME -> BoardsModule(reactContext)
        NativeAppLockSpec.NAME -> AppLockModule(reactContext)
        NativeAppIconSpec.NAME -> AppIconModule(reactContext)
        NativeBillingSpec.NAME -> BillingModule(reactContext)
        NativeRemindersSpec.NAME -> RemindersModule(reactContext)
        NativeBackupSpec.NAME -> BackupModule(reactContext)
        NativeReportPdfSpec.NAME -> ReportPdfModule(reactContext)
        NativeScreenTimeSpec.NAME -> ScreenTimeModule(reactContext)
        NativePhotosSpec.NAME -> PhotosModule(reactContext)
        NativeUpdatesSpec.NAME -> UpdatesModule(reactContext)
        else -> null
      }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
    listOf(
        NativeWidgetBridgeSpec.NAME,
        NativeQuickAddWindowSpec.NAME,
        NativeTimerWidgetSpec.NAME,
        NativeHabitWidgetSpec.NAME,
        NativeStatsWidgetSpec.NAME,
        NativeBoardsSpec.NAME,
        NativeAppLockSpec.NAME,
        NativeAppIconSpec.NAME,
        NativeBillingSpec.NAME,
        NativeRemindersSpec.NAME,
        NativeBackupSpec.NAME,
        NativeReportPdfSpec.NAME,
        NativeScreenTimeSpec.NAME,
        NativePhotosSpec.NAME,
        NativeUpdatesSpec.NAME,
    ).associateWith { name ->
      ReactModuleInfo(
          name = name,
          className = name,
          canOverrideExistingModule = false,
          needsEagerInit = false,
          isCxxModule = false,
          isTurboModule = true,
      )
    }
  }
}
