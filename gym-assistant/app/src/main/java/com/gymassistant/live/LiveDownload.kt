package com.gymassistant.live

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.gymassistant.R
import com.gymassistant.talk.LiveVoice
import com.gymassistant.ui.JsonWriter
import com.gymassistant.ui.WebActivity
import java.io.File
import java.io.IOException

/** Fetches the live voice, also while the app is out of sight. The page starts and stops it. */
class LiveDownload : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val title = intent?.getStringExtra(TITLE).orEmpty()
        ServiceCompat.startForeground(this, NOTE, note(title, 0), if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0)
        if (worker?.isAlive == true) return START_NOT_STICKY
        wanted = true
        trouble = null
        val files = files(this)
        val app = applicationContext
        phase = "loading"
        worker = Thread({
            var shown = 0L
            try {
                files.fetch(go = { wanted }, checking = { phase = "checking"; tell(app) }) { have ->
                    phase = "loading"
                    val now = System.currentTimeMillis()
                    if (now - shown > 400) {
                        shown = now
                        tell(app)
                        getSystemService(NotificationManager::class.java).notify(NOTE, note(title, (have * 100 / files.size).toInt()))
                    }
                }
            } catch (e: LiveFiles.Failed) {
                Log.w(TAG, "Fetching failed", e)
                trouble = e.trouble
            } catch (e: IOException) {
                Log.w(TAG, "Fetching failed", e)
                trouble = LiveFiles.Trouble.NETWORK
            } catch (e: InterruptedException) { /* asked to stop */ }
            phase = ""
            wanted = false
            tell(app)
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            stopSelf()
        }, "live-download").apply { start() }
        tell(app)
        return START_NOT_STICKY
    }

    /** Android 15 ends such work after six hours. What was fetched stays. */
    override fun onTimeout(startId: Int, fgsType: Int) = pause()

    override fun onDestroy() { pause(); super.onDestroy() }

    private fun note(title: String, percent: Int): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL, title.ifEmpty { getString(R.string.app_name) }, NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, WebActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CHANNEL).setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle(title)
            .setProgress(100, percent, percent == 0).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open).build()
    }

    companion object {
        private const val TAG = "LiveDownload"
        private const val CHANNEL = "live"
        private const val NOTE = 7
        private const val TITLE = "title"

        @Volatile private var worker: Thread? = null
        @Volatile private var wanted = false
        @Volatile private var phase = ""
        @Volatile private var trouble: LiveFiles.Trouble? = null
        /** Hears of every change while the page is there. */
        @Volatile var listener: ((String) -> Unit)? = null

        // Not part of a backup, and gone with the app.
        fun files(context: Context) = LiveFiles(File(context.noBackupFilesDir, "live"))

        fun start(context: Context, title: String) {
            val files = files(context)
            if (files.ready) { tell(context); return }
            if (files.missingSpace() > 0) { trouble = LiveFiles.Trouble.SPACE; tell(context); return }
            ContextCompat.startForegroundService(context, Intent(context, LiveDownload::class.java).putExtra(TITLE, title))
        }

        /** What has been fetched stays and is used the next time. */
        fun pause() { wanted = false; worker?.interrupt() }

        fun delete(context: Context) {
            pause()
            val app = context.applicationContext
            val before = worker
            Thread { before?.join(); files(app).delete(); trouble = null; tell(app) }.start()
        }

        /** The JSON of a LiveFilesEvent of the page's contract. */
        fun state(context: Context): String {
            val files = files(context)
            return stateJson(LiveVoice.isPossible(), files.ready, phase, files.have(), files.size, files.missingSpace(), trouble,
                context.getSystemService(ConnectivityManager::class.java)?.isActiveNetworkMetered == true)
        }

        internal fun stateJson(possible: Boolean, ready: Boolean, phase: String, have: Long, size: Long, missing: Long, trouble: LiveFiles.Trouble?, metered: Boolean) =
            JsonWriter().apply {
                obj {
                    field("type", "live_files")
                    field("state", when { !possible -> "impossible"; ready -> "ready"; phase.isNotEmpty() -> phase; have > 0 -> "paused"; else -> "none" })
                    field("have", have); field("size", size); field("missing", missing)
                    field("trouble", trouble?.name?.lowercase() ?: ""); field("metered", metered)
                }
            }.toString()

        private fun tell(context: Context) { listener?.invoke(state(context)) }
    }
}
