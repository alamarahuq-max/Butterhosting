package app.butter.host

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import java.io.File

/** Runs the bundled Bedrock server (libdragonfly.so) as a foreground service, capped for the device. */
class ServerService : Service() {
    private var proc: Process? = null
    private var wake: PowerManager.WakeLock? = null

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        if (i?.action == "stop") { stopServer(); stopSelf(); return START_NOT_STICKY }
        startForeground(1, notification())
        val p = getSharedPreferences("s", 0)
        startServer(i?.getStringExtra("name") ?: p.getString("name", "Butter Host")!!, i?.getIntExtra("memMb", 400) ?: 400,
            i?.getIntExtra("radius", 6) ?: 6, i?.getIntExtra("max", 8) ?: 8)
        return START_STICKY
    }

    private fun notification(): Notification {
        val ch = "server"
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(ch, "Server", NotificationManager.IMPORTANCE_LOW))
        val pi = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, ch).setContentTitle("Butter Host").setContentText("Your server is running")
            .setSmallIcon(android.R.drawable.stat_sys_upload).setContentIntent(pi).setOngoing(true).build()
    }

    @Synchronized private fun startServer(name: String, memMb: Int, radius: Int, max: Int) {
        if (proc?.isAlive == true) return
        val bin = File(applicationInfo.nativeLibraryDir, "libdragonfly.so")
        val dir = File(filesDir, "world").apply { mkdirs() }
        val log = File(dir, "server.log")
        // The Go runtime keeps its heap under GOMEMLIMIT, so this is the device's RAM budget for the server.
        val pb = ProcessBuilder(bin.absolutePath).directory(dir).redirectErrorStream(true).redirectOutput(log)
        pb.environment().apply {
            put("GOMEMLIMIT", "${memMb * 3 / 4}MiB"); put("GOGC", "50"); put("HOME", dir.absolutePath)
            put("BUTTER_NAME", name); put("BUTTER_RADIUS", radius.toString()); put("BUTTER_MAX_PLAYERS", max.toString())
        }
        wake = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "butter:server").apply { acquire() }
        proc = pb.start()
        getSharedPreferences("s", 0).edit().putBoolean("running", true).apply()
    }

    @Synchronized private fun stopServer() {
        proc?.destroy(); proc = null
        wake?.let { if (it.isHeld) it.release() }
        getSharedPreferences("s", 0).edit().putBoolean("running", false).apply()
    }

    override fun onDestroy() { stopServer(); super.onDestroy() }
}
