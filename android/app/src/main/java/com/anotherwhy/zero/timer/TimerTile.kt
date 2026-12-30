package com.anotherwhy.zero.timer

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.anotherwhy.zero.R
import java.text.DateFormat
import java.util.Date

/**
 * Start and stop from the panel pulled down over any app, or over the lock screen. The same two
 * presses the widget has: queued with their time (TimerStore), and saved when the app next runs. With
 * several running it is the button of the last one started; stopped, it turns into the next one's.
 */
class TimerTile : TileService() {

  override fun onStartListening() = draw()

  override fun onClick() {
    val state = TimerStore.state(this)
    val running = state?.running
    when {
      // Before the app has been set up there is nobody to keep time for.
      state?.ready != true -> open(TimerRenderer.openApp(this), launchIntent())
      running == null -> TimerStore.queueStart(this, "", "", "")
      // One with no name stops and asks what it was, as it does from the widget.
      running.title.isEmpty() ->
          open(TimerRenderer.finish(this, running, REQUEST_FINISH), TimerRenderer.finishIntent(this, running))
      else -> TimerStore.queueStop(this, running.id)
    }
    TimerWidgetProvider.updateAll(this)
    draw()
  }

  private fun draw() {
    val tile = qsTile ?: return
    val running = TimerStore.state(this)?.running
    tile.state = if (running == null) Tile.STATE_INACTIVE else Tile.STATE_ACTIVE
    tile.icon = Icon.createWithResource(this, if (running == null) R.drawable.ic_timer_play else R.drawable.ic_timer_stop)
    tile.label = running?.title?.ifEmpty { null } ?: getString(R.string.timer_widget_name)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = running?.let { DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(it.startAt)) }
    }
    tile.updateTile()
  }

  private fun launchIntent(): Intent? = packageManager.getLaunchIntentForPackage(packageName)

  /** Closes the panel and opens [pending]; Android before 14 takes the [intent] itself. */
  @Suppress("DEPRECATION")
  private fun open(pending: PendingIntent, intent: Intent?) = unlockAndRun {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(pending)
    } else if (intent != null) {
      startActivityAndCollapse(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  companion object {
    private const val REQUEST_FINISH = 40

    /** Has the system ask for a new face when the timer changed somewhere else. */
    fun refresh(context: Context) {
      try {
        requestListeningState(context, ComponentName(context, TimerTile::class.java))
      } catch (e: RuntimeException) {
        // Some phones refuse while the panel is not theirs to touch; it is drawn when next pulled down.
      }
    }
  }
}
