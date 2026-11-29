package app.butter.host

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.ViewGroup
import android.widget.*
import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

/** One screen: name, address, Start / Stop. */
class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var addr: TextView
    private lateinit var btn: Button
    private lateinit var logv: TextView
    private val h = Handler(Looper.getMainLooper())

    private fun running() = getSharedPreferences("s", 0).getBoolean("running", false)
    private fun ip(): String? = NetworkInterface.getNetworkInterfaces().toList().flatMap { it.inetAddresses.toList() }
        .firstOrNull { it is Inet4Address && !it.isLoopbackAddress }?.hostAddress

    private fun tv(t: String, sp: Float, c: Int, bold: Boolean = false) = TextView(this).apply {
        text = t; textSize = sp; setTextColor(c); if (bold) typeface = Typeface.DEFAULT_BOLD
        setPadding(0, 0, 0, 24)
    }

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(56, 120, 56, 56); setBackgroundColor(Color.parseColor("#17120D")) }
        root.addView(tv("Butter Host", 30f, Color.parseColor("#FFD23F"), true))
        status = tv("", 20f, Color.WHITE); root.addView(status)
        addr = tv("", 18f, Color.parseColor("#C9BBA5")); root.addView(addr)
        btn = Button(this).apply { textSize = 18f; setOnClickListener { toggle() } }
        root.addView(btn, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(tv("A small Bedrock server for friends on the same Wi-Fi. It keeps its memory under about 400 MB. Add the address above in Minecraft: Play, Servers, Add Server.", 14f, Color.parseColor("#9A8F7E")).apply { setPadding(0, 40, 0, 24) })
        logv = tv("", 11f, Color.parseColor("#7D7062")).apply { typeface = Typeface.MONOSPACE }
        root.addView(ScrollView(this).apply { addView(logv) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
    }

    private fun toggle() {
        val i = Intent(this, ServerService::class.java)
        if (running()) { i.action = "stop"; startService(i) }
        else { i.putExtra("name", "Butter Phone").putExtra("memMb", 400); if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i) }
        getSharedPreferences("s", 0).edit().putBoolean("running", !running()).apply()
        refresh()
    }

    private fun refresh() {
        val on = running()
        status.text = if (on) "Server is running" else "Server is stopped"
        val a = ip(); addr.text = if (a == null) "No Wi-Fi connection" else "Address  $a\nPort  19132"
        btn.text = if (on) "Stop server" else "Start server"
        val f = File(filesDir, "world/server.log")
        logv.text = if (f.exists()) f.readLines().takeLast(14).joinToString("\n") else ""
    }

    private val tick = object : Runnable { override fun run() { refresh(); h.postDelayed(this, 2000) } }
    override fun onResume() { super.onResume(); tick.run() }
    override fun onPause() { super.onPause(); h.removeCallbacks(tick) }
}
