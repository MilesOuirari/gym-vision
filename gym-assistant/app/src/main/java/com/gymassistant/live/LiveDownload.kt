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
import com.gymassistant.ui.JsonWriter
import com.gymassistant.ui.WebActivity
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap

/**
 * Fetches the models somebody wants, one after the other, also while the app is out of sight. The
 * page starts and stops it.
 */
class LiveDownload : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val pack = intent?.getStringExtra(PACK)?.let { name -> Pack.entries.firstOrNull { it.name == name } }
        val title = intent?.getStringExtra(TITLE).orEmpty()
        ServiceCompat.startForeground(this, NOTE, note(title, 0), if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0)
        synchronized(lock) {
            if (pack != null) {
                trouble.remove(pack)
                phase[pack] = "loading"
                if (pack != now && waiting.none { it.first == pack }) waiting += pack to title
                else if (pack == now) wanted = true
            }
            if (worker == null && waiting.isNotEmpty()) worker = Thread(::work, "model-download").apply { start() }
            else if (worker == null) { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE); stopSelf() }
        }
        if (pack != null) tell(applicationContext, pack)
        return START_NOT_STICKY
    }

    private fun work() {
        while (true) {
            val (pack, title) = synchronized(lock) {
                val next = waiting.removeFirstOrNull()
                now = next?.first
                wanted = next != null
                if (next == null) {
                    worker = null
                    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
                    stopSelf()
                }
                next
            } ?: return
            fetch(pack, title)
            synchronized(lock) { now = null; phase.remove(pack); (lock as Object).notifyAll() }
            tell(applicationContext, pack)
        }
    }

    private fun fetch(pack: Pack, title: String) {
        val files = pack.files(this)
        var shown = 0L
        try {
            files.fetch(go = { wanted }, checking = { phase[pack] = "checking"; tell(applicationContext, pack) }) { have ->
                phase[pack] = "loading"
                val time = System.currentTimeMillis()
                if (time - shown > 400) {
                    shown = time
                    tell(applicationContext, pack)
                    getSystemService(NotificationManager::class.java).notify(NOTE, note(title, (have * 100 / files.size).toInt()))
                }
            }
        } catch (e: LiveFiles.Failed) {
            Log.w(TAG, "Fetching failed", e)
            trouble[pack] = e.trouble
        } catch (e: IOException) {
            Log.w(TAG, "Fetching failed", e)
            trouble[pack] = LiveFiles.Trouble.NETWORK
        } catch (e: InterruptedException) { /* asked to stop */ }
    }

    /** Android 15 ends such work after six hours. What was fetched stays. */
    override fun onTimeout(startId: Int, fgsType: Int) { pauseAll() }

    override fun onDestroy() { pauseAll(); super.onDestroy() }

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
        private const val PACK = "pack"

        private val lock = Any()
        private val waiting = ArrayDeque<Pair<Pack, String>>()
        private var worker: Thread? = null
        @Volatile private var now: Pack? = null
        /** Whether the one that is being fetched is still wanted. */
        @Volatile private var wanted = false
        private val phase = ConcurrentHashMap<Pack, String>()
        private val trouble = ConcurrentHashMap<Pack, LiveFiles.Trouble>()
        /** Hears of every change while the page is there. */
        @Volatile var listener: ((Pack, String) -> Unit)? = null

        fun start(context: Context, pack: Pack, title: String) {
            val files = pack.files(context)
            if (files.ready) { tell(context, pack); return }
            if (files.missingSpace() > 0) { trouble[pack] = LiveFiles.Trouble.SPACE; tell(context, pack); return }
            ContextCompat.startForegroundService(context, Intent(context, LiveDownload::class.java).putExtra(TITLE, title).putExtra(PACK, pack.name))
        }

        /** What has been fetched stays and is used the next time. */
        fun pause(context: Context, pack: Pack) {
            val waited = synchronized(lock) {
                if (pack == now) { wanted = false; worker?.interrupt(); false }
                else waiting.removeAll { it.first == pack }.also { if (it) phase.remove(pack) }
            }
            if (waited) tell(context, pack)
        }

        private fun pauseAll() = synchronized(lock) {
            waiting.forEach { phase.remove(it.first) }
            waiting.clear()
            wanted = false
            worker?.interrupt()
        }

        fun delete(context: Context, pack: Pack) {
            pause(context, pack)
            val app = context.applicationContext
            Thread {
                synchronized(lock) { while (now == pack) (lock as Object).wait() }
                pack.files(app).delete()
                trouble.remove(pack)
                tell(app, pack)
            }.start()
        }

        /** The JSON of a ModelFilesEvent of the page's contract. */
        fun state(context: Context, pack: Pack): String {
            val files = pack.files(context)
            return stateJson(pack.event, pack.isPossible(context), files.ready, phase[pack].orEmpty(), files.have(), files.size, files.missingSpace(), trouble[pack],
                context.getSystemService(ConnectivityManager::class.java)?.isActiveNetworkMetered == true)
        }

        internal fun stateJson(event: String, possible: Boolean, ready: Boolean, phase: String, have: Long, size: Long, missing: Long, trouble: LiveFiles.Trouble?, metered: Boolean) =
            JsonWriter().apply {
                obj {
                    field("type", event)
                    field("state", when { !possible -> "impossible"; ready -> "ready"; phase.isNotEmpty() -> phase; have > 0 -> "paused"; else -> "none" })
                    field("have", have); field("size", size); field("missing", missing)
                    field("trouble", trouble?.name?.lowercase() ?: ""); field("metered", metered)
                }
            }.toString()

        private fun tell(context: Context, pack: Pack) { listener?.invoke(pack, state(context, pack)) }
    }
}
