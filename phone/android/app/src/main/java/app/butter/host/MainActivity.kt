package app.butter.host

import android.Manifest
import android.app.Activity
import android.app.UiModeManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.URL
import kotlin.concurrent.thread

/** Dashboard for the phone / TV server: address, players, memory, uptime, start and stop, a few settings. Works with touch and a TV remote. */
class MainActivity : Activity() {
    private val BG = Color.parseColor("#0A0E1A"); private val CARD = Color.parseColor("#121A2E"); private val LINE = Color.parseColor("#1F2A47")
    private val BUTTER = Color.parseColor("#5EEAD4"); private val INK = Color.parseColor("#EAF0FF"); private val MUTE = Color.parseColor("#8A97B8")
    private val GREEN = Color.parseColor("#34D399"); private val AMBER = Color.parseColor("#FBBF24"); private val RED = Color.parseColor("#F87171")

    private val h = Handler(Looper.getMainLooper())
    private var tv = false
    private var scale = 1f
    private lateinit var pill: TextView; private lateinit var dot: View
    private lateinit var addr: TextView; private lateinit var port: TextView
    private lateinit var pVal: TextView; private lateinit var pSub: TextView
    private lateinit var mVal: TextView; private lateinit var mSub: TextView; private lateinit var mBar: Graph; private lateinit var pGraph: Graph
    private lateinit var uVal: TextView; private lateinit var uSub: TextView
    private lateinit var btn: Button; private lateinit var logv: TextView; private lateinit var logCard: LinearLayout
    private var stats: JSONObject? = null
    private var starting = false
    private var ticks = 0

    private val prefs get() = getSharedPreferences("s", 0)
    private fun dp(v: Float) = (v * scale * resources.displayMetrics.density).toInt()
    private fun ip(): String? = try { NetworkInterface.getNetworkInterfaces().toList().flatMap { it.inetAddresses.toList() }
        .firstOrNull { it is Inet4Address && !it.isLoopbackAddress }?.hostAddress } catch (e: Exception) { null }

    private fun round(c: Int, r: Float, stroke: Int = 0) = GradientDrawable().apply { setColor(c); cornerRadius = dp(r).toFloat(); if (stroke != 0) setStroke(dp(1f), stroke) }
    /** Button background that shows a clear butter ring when focused with a remote or keyboard. */
    private fun focusBg(c: Int, r: Float): StateListDrawable = StateListDrawable().apply {
        addState(intArrayOf(android.R.attr.state_focused), GradientDrawable().apply { setColor(c); cornerRadius = dp(r).toFloat(); setStroke(dp(3f), Color.WHITE) })
        addState(intArrayOf(android.R.attr.state_pressed), round(Color.argb(200, Color.red(c), Color.green(c), Color.blue(c)), r))
        addState(intArrayOf(), round(c, r))
    }
    private fun text(t: String, sp: Float, c: Int = INK, bold: Boolean = false) = TextView(this).apply {
        text = t; setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, sp * scale); setTextColor(c); if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        includeFontPadding = false
    }
    private fun card(vararg v: View) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; background = round(CARD, 16f, LINE); setPadding(dp(18f), dp(16f), dp(18f), dp(16f))
        v.forEach { addView(it) }
    }
    private fun lp(w: Int = ViewGroup.LayoutParams.MATCH_PARENT, h: Int = ViewGroup.LayoutParams.WRAP_CONTENT, top: Float = 0f, weight: Float = 0f) =
        LinearLayout.LayoutParams(w, h, weight).apply { topMargin = dp(top) }
    private fun button(label: String, bg: Int, fg: Int, onClick: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; setTextColor(fg); setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 16f * scale); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        background = focusBg(bg, 12f); stateListAnimator = null; minHeight = dp(48f); minimumHeight = dp(48f); isFocusable = true; setOnClickListener { onClick() }
    }

    /** Live area graph: newest sample on the right, optional cap line, optional stepped look. */
    class Graph(c: Context, private val step: Boolean = false) : View(c) {
        val data = ArrayList<Float>(); var top = 1f; var color = Color.parseColor("#5EEAD4")
        private val grid = Color.parseColor("#1F2A47")
        private val line = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { style = android.graphics.Paint.Style.STROKE; strokeWidth = 4f; strokeJoin = android.graphics.Paint.Join.ROUND }
        private val fill = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
        private val gp = android.graphics.Paint().apply { color = grid; strokeWidth = 2f }
        fun push(v: Float, cap: Float) { data.add(v); while (data.size > 60) data.removeAt(0); top = cap; invalidate() }
        override fun onDraw(cv: android.graphics.Canvas) {
            val w = width.toFloat(); val h = height.toFloat()
            for (i in 0..3) cv.drawLine(0f, h * i / 3f, w, h * i / 3f, gp)
            if (data.size < 2) return
            val path = android.graphics.Path(); val n = 60f
            val x0 = w - (data.size - 1) * w / (n - 1)
            data.forEachIndexed { i, v ->
                val x = x0 + i * w / (n - 1); val y = h - (v / top).coerceIn(0f, 1f) * (h - 6f) - 3f
                if (i == 0) path.moveTo(x, y) else { if (step) path.lineTo(x, h - (data[i - 1] / top).coerceIn(0f, 1f) * (h - 6f) - 3f); path.lineTo(x, y) }
            }
            val area = android.graphics.Path(path); area.lineTo(w, h); area.lineTo(x0, h); area.close()
            fill.shader = android.graphics.LinearGradient(0f, 0f, 0f, h, Color.argb(110, Color.red(color), Color.green(color), Color.blue(color)), Color.argb(0, Color.red(color), Color.green(color), Color.blue(color)), android.graphics.Shader.TileMode.CLAMP)
            cv.drawPath(area, fill); line.color = color; cv.drawPath(path, line)
        }
    }

    private fun memChoices() = if (tv) intArrayOf(150, 200, 250, 300, 400) else intArrayOf(200, 300, 400, 600, 800)
    private fun conf(k: String, d: Int) = prefs.getInt(k, d)

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        tv = (getSystemService(Context.UI_MODE_SERVICE) as UiModeManager).currentModeType == Configuration.UI_MODE_TYPE_TELEVISION
        scale = if (tv) 1.35f else 1f
        if (Build.VERSION.SDK_INT >= 33 && !tv) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)

        if (tv) { buildTv(); return }
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18f), dp(22f), dp(18f), dp(28f)) }

        // header
        val head = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        val ttl = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        ttl.addView(text("Butter Host", 26f, BUTTER, true)); ttl.addView(text(if (tv) "Running on this TV" else "Running on this phone", 13f, MUTE))
        head.addView(ttl, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val pillBox = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; background = round(CARD, 20f, LINE); setPadding(dp(12f), dp(7f), dp(14f), dp(7f)) }
        dot = View(this).apply { background = round(MUTE, 6f) }; pillBox.addView(dot, LinearLayout.LayoutParams(dp(10f), dp(10f)).apply { rightMargin = dp(8f) })
        pill = text("Stopped", 14f, INK, true); pillBox.addView(pill)
        head.addView(pillBox)
        col.addView(head)

        // address
        addr = text("", 30f, BUTTER, true); port = text("", 14f, MUTE)
        val copy = button("Copy address", LINE, INK) { copyAddr() }
        col.addView(card(text("Join with Minecraft Bedrock", 13f, MUTE), addr.also { (it.layoutParams as? LinearLayout.LayoutParams) }, port, copy.also { }), lp(top = 18f))
        (copy.parent as LinearLayout).let { it.removeView(copy); it.addView(copy, lp(top = 12f)) }
        (addr.parent as LinearLayout).let { it.removeView(addr); it.addView(addr, 1, lp(top = 6f)) }

        // graphs
        pVal = text("0", 40f, INK, true); pSub = text("of 8 players", 13f, MUTE)
        mVal = text("0", 40f, INK, true); mSub = text("MB of 400", 13f, MUTE); mBar = Graph(this); pGraph = Graph(this, true).apply { color = Color.parseColor("#A78BFA") }
        uVal = text("0:00", 22f, INK, true); uSub = text("uptime", 13f, MUTE)
        fun gcard(title: String, v: TextView, sub: TextView, g: Graph): LinearLayout {
            val top = LinearLayout(this).apply { gravity = Gravity.BOTTOM }
            top.addView(v); top.addView(sub.apply { setPadding(dp(8f), 0, 0, dp(5f)) })
            return card(text(title, 13f, MUTE), top.also { it.setPadding(0, dp(6f), 0, dp(10f)) }, g.also { it.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(84f)) })
        }
        val gr = LinearLayout(this).apply { orientation = if (tv) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL }
        gr.addView(gcard("Memory", mVal, mSub, mBar), if (tv) lp(0, weight = 1f).apply { rightMargin = dp(6f) } else lp(top = 0f))
        gr.addView(gcard("Players", pVal, pSub, pGraph), if (tv) lp(0, weight = 1f).apply { leftMargin = dp(6f) } else lp(top = 12f))
        col.addView(gr, lp(top = 12f))
        val up = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; background = round(CARD, 16f, LINE); setPadding(dp(18f), dp(14f), dp(18f), dp(14f)) }
        up.addView(text("Uptime", 13f, MUTE), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)); up.addView(uVal)
        col.addView(up, lp(top = 12f))

        // start / stop
        btn = button("Start server", BUTTER, Color.parseColor("#04201C")) { toggle() }
        btn.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 18f * scale); btn.minHeight = dp(56f); btn.minimumHeight = dp(56f)
        col.addView(btn, lp(top = 14f))

        // settings
        val set = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        set.addView(text("Settings", 16f, INK, true))
        if (!tv) set.addView(nameRow(), lp(top = 10f))
        set.addView(stepRow("Memory limit", { "${conf("mem", if (tv) 250 else 400)} MB" }, { d -> val c = memChoices(); val i = c.indexOf(conf("mem", if (tv) 250 else 400)).coerceAtLeast(0); prefs.edit().putInt("mem", c[(i + d).coerceIn(0, c.size - 1)]).apply() }), lp(top = 10f))
        set.addView(stepRow("View distance", { "${conf("radius", if (tv) 4 else 6)} chunks" }, { d -> prefs.edit().putInt("radius", (conf("radius", if (tv) 4 else 6) + d).coerceIn(3, 10)).apply() }), lp(top = 6f))
        set.addView(stepRow("Max players", { "${conf("max", if (tv) 4 else 8)}" }, { d -> prefs.edit().putInt("max", (conf("max", if (tv) 4 else 8) + d).coerceIn(1, 20)).apply() }), lp(top = 6f))
        set.addView(text("Changes apply the next time you start the server.", 12f, MUTE), lp(top = 8f))
        col.addView(card(set), lp(top = 14f))

        // how to join
        col.addView(card(text("How friends join", 16f, INK, true),
            text("Open Minecraft on the same Wi-Fi, choose Play, then Servers, then Add Server. Type the address and port above and save.", 14f, MUTE).apply { setPadding(0, dp(8f), 0, 0) }), lp(top = 14f))

        // log
        logv = text("", 11f, MUTE).apply { typeface = Typeface.MONOSPACE }
        logCard = card(logv).apply { visibility = View.GONE }
        val logBtn = button("Show log", LINE, INK) {}
        logBtn.setOnClickListener { logCard.visibility = if (logCard.visibility == View.GONE) View.VISIBLE else View.GONE; logBtn.text = if (logCard.visibility == View.VISIBLE) "Hide log" else "Show log" }
        col.addView(logBtn, lp(top = 14f)); col.addView(logCard, lp(top = 8f))

        val sv = ScrollView(this).apply { setBackgroundColor(BG); isFillViewport = true; addView(col, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }
        // keep it readable on a wide TV screen
        val wrap = FrameLayout(this).apply { setBackgroundColor(BG) }
        wrap.addView(sv, FrameLayout.LayoutParams(minOf(resources.displayMetrics.widthPixels, dp(760f)), ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER_HORIZONTAL))
        setContentView(wrap)
        btn.requestFocus()
    }

    /** Full-screen landscape dashboard for TVs: no scrolling, everything visible at once, graphs fill the free space. */
    private fun buildTv() {
        scale = 1.25f
        val root = LinearLayout(this).apply { setBackgroundColor(BG); setPadding(dp(44f), dp(32f), dp(44f), dp(32f)) }
        fun w(weight: Float, top: Float = 0f) = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply { topMargin = dp(top) }
        fun hv(weight: Float = 1f) = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight)
        fun vh(weight: Float = 1f, top: Float = 0f) = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, weight).apply { topMargin = dp(top) }

        // left: identity, address, controls
        val left = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val head = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        head.addView(text("Butter Host", 34f, BUTTER, true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val pillBox = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; background = round(CARD, 20f, LINE); setPadding(dp(14f), dp(8f), dp(16f), dp(8f)) }
        dot = View(this).apply { background = round(MUTE, 6f) }; pillBox.addView(dot, LinearLayout.LayoutParams(dp(11f), dp(11f)).apply { rightMargin = dp(9f) })
        pill = text("Stopped", 16f, INK, true); pillBox.addView(pill); head.addView(pillBox)
        left.addView(head)
        addr = text("", 46f, BUTTER, true); port = text("", 16f, MUTE)
        val copy = button("Copy address", LINE, INK) { copyAddr() }
        val ac = card(text("Join with Minecraft Bedrock", 15f, MUTE), addr, port)
        (addr.layoutParams as? LinearLayout.LayoutParams)
        ac.removeView(addr); ac.addView(addr, 1, lp(top = 10f)); ac.addView(copy, lp(top = 16f))
        left.addView(ac, lp(top = 22f))
        btn = button("Start server", BUTTER, Color.parseColor("#04201C")) { toggle() }
        btn.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 22f * scale); btn.minHeight = dp(72f); btn.minimumHeight = dp(72f)
        left.addView(btn, lp(top = 16f))
        left.addView(card(text("How friends join", 16f, INK, true),
            text("On a phone on the same Wi-Fi: Minecraft, Play, Servers, Add Server. Type the address and port, then save.", 15f, MUTE).apply { setPadding(0, dp(8f), 0, 0) }), lp(top = 16f))
        root.addView(left, hv(4f))

        // right: big graphs on top, settings strip below
        val right = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        pVal = text("0", 56f, INK, true); pSub = text("of 4 players", 16f, MUTE)
        mVal = text("0", 56f, INK, true); mSub = text("MB of 250", 16f, MUTE); mBar = Graph(this); pGraph = Graph(this, true).apply { color = Color.parseColor("#A78BFA") }
        uVal = text("0:00", 34f, INK, true); uSub = text("uptime", 14f, MUTE)
        fun gcard(title: String, v: TextView, sub: TextView, g: Graph): LinearLayout {
            val top = LinearLayout(this).apply { gravity = Gravity.BOTTOM; setPadding(0, dp(6f), 0, dp(12f)) }
            top.addView(v); top.addView(sub.apply { setPadding(dp(10f), 0, 0, dp(8f)) })
            return card(text(title, 15f, MUTE), top, g.also { it.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f) })
        }
        val graphs = LinearLayout(this)
        graphs.addView(gcard("Memory", mVal, mSub, mBar), hv(1f).apply { rightMargin = dp(8f) })
        graphs.addView(gcard("Players", pVal, pSub, pGraph), hv(1f).apply { leftMargin = dp(8f) })
        right.addView(graphs, vh(3f))
        fun stat(label: String, value: View) = card(text(label, 14f, MUTE), value.also { (it.parent as? ViewGroup)?.removeView(it) })
        fun stepCard(label: String, value: () -> String, change: (Int) -> Unit): LinearLayout {
            val v = text(value(), 20f, INK, true).apply { gravity = Gravity.CENTER }
            fun st(sym: String, d: Int) = button(sym, LINE, INK) { change(d); v.text = value() }.apply { minWidth = dp(52f); minimumWidth = dp(52f); setPadding(0, 0, 0, 0) }
            val r = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
            r.addView(st("\u2212", -1), LinearLayout.LayoutParams(dp(52f), dp(48f))); r.addView(v, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)); r.addView(st("+", 1), LinearLayout.LayoutParams(dp(52f), dp(48f)))
            return card(text(label, 14f, MUTE), r.also { it.setPadding(0, dp(10f), 0, 0) })
        }
        val strip = LinearLayout(this)
        strip.addView(stat("Uptime", uVal), hv(1f).apply { rightMargin = dp(8f) })
        strip.addView(stepCard("Memory limit", { "${conf("mem", 250)} MB" }, { d -> val c = memChoices(); val i = c.indexOf(conf("mem", 250)).coerceAtLeast(0); prefs.edit().putInt("mem", c[(i + d).coerceIn(0, c.size - 1)]).apply() }), hv(1.3f).apply { leftMargin = dp(8f); rightMargin = dp(8f) })
        strip.addView(stepCard("View distance", { "${conf("radius", 4)} chunks" }, { d -> prefs.edit().putInt("radius", (conf("radius", 4) + d).coerceIn(3, 8)).apply() }), hv(1.3f).apply { leftMargin = dp(8f); rightMargin = dp(8f) })
        strip.addView(stepCard("Max players", { "${conf("max", 4)}" }, { d -> prefs.edit().putInt("max", (conf("max", 4) + d).coerceIn(1, 10)).apply() }), hv(1.3f).apply { leftMargin = dp(8f) })
        right.addView(strip, vh(1f, 16f).apply { height = ViewGroup.LayoutParams.WRAP_CONTENT; weight = 0f })
        root.addView(right, hv(7f).apply { leftMargin = dp(32f) })
        logv = text("", 11f, MUTE); logCard = card(logv).apply { visibility = View.GONE }
        setContentView(root); btn.requestFocus()
    }

    private fun nameRow(): View = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL
        addView(text("Server name", 14f, MUTE), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        addView(EditText(this@MainActivity).apply {
            setText(prefs.getString("name", "Butter Host")); setTextColor(INK); setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 15f); inputType = InputType.TYPE_CLASS_TEXT
            setSingleLine(); background = round(BG, 10f, LINE); setPadding(dp(12f), dp(8f), dp(12f), dp(8f)); filters = arrayOf(android.text.InputFilter.LengthFilter(32))
            addTextChangedListener(object : android.text.TextWatcher { override fun afterTextChanged(e: android.text.Editable?) { prefs.edit().putString("name", e.toString()).apply() }
                override fun beforeTextChanged(a: CharSequence?, b: Int, c: Int, d: Int) {}; override fun onTextChanged(a: CharSequence?, b: Int, c: Int, d: Int) {} })
        }, LinearLayout.LayoutParams(dp(200f), ViewGroup.LayoutParams.WRAP_CONTENT))
    }

    private fun stepRow(label: String, value: () -> String, change: (Int) -> Unit): View {
        val v = text(value(), 15f, INK, true).apply { gravity = Gravity.CENTER; minWidth = dp(96f) }
        fun step(sym: String, d: Int) = button(sym, LINE, INK) { change(d); v.text = value() }.apply { minWidth = dp(44f); minimumWidth = dp(44f); minHeight = dp(40f); minimumHeight = dp(40f); setPadding(0, 0, 0, 0) }
        return LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(text(label, 14f, MUTE), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(step("\u2212", -1), LinearLayout.LayoutParams(dp(44f), dp(40f))); addView(v); addView(step("+", 1), LinearLayout.LayoutParams(dp(44f), dp(40f)))
        }
    }

    private fun copyAddr() {
        val a = ip() ?: return toast("No Wi-Fi connection")
        (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("address", a)); toast("Copied $a")
    }
    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_SHORT).show()

    private fun toggle() {
        val i = Intent(this, ServerService::class.java)
        if (prefs.getBoolean("running", false)) { i.action = "stop"; startService(i); starting = false; stats = null }
        else {
            i.putExtra("name", prefs.getString("name", "Butter Host")).putExtra("memMb", conf("mem", if (tv) 250 else 400))
                .putExtra("radius", conf("radius", if (tv) 4 else 6)).putExtra("max", conf("max", if (tv) 4 else 8)); starting = true
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
        }
        refresh()
    }

    private fun poll() {
        thread {
            val j = try { val c = URL("http://127.0.0.1:19133/stats").openConnection() as HttpURLConnection; c.connectTimeout = 600; c.readTimeout = 800
                JSONObject(c.inputStream.bufferedReader().readText()) } catch (e: Exception) { null }
            runOnUiThread { stats = j; if (j != null) starting = false; refresh() }
        }
    }

    private fun refresh() {
        val on = stats != null; val want = prefs.getBoolean("running", false)
        val (label, color) = when { on -> "Online" to GREEN; want || starting -> "Starting" to AMBER; else -> "Stopped" to MUTE }
        pill.text = label; dot.background = round(color, 6f)
        val a = ip(); addr.text = a ?: "No Wi-Fi"; port.text = if (a == null) "Connect this device to Wi-Fi first" else "Port 19132"
        val max = stats?.optInt("max", conf("max", 8)) ?: conf("max", if (tv) 4 else 8)
        pVal.text = (stats?.optInt("players", 0) ?: 0).toString(); pSub.text = "of $max players"
        val cap = conf("mem", if (tv) 250 else 400); val rss = stats?.optDouble("rss_mb", 0.0) ?: 0.0
        mVal.text = if (on) rss.toInt().toString() else "0"; mSub.text = "MB of $cap"; mBar.color = if (rss > cap * 0.9) RED else BUTTER
        if (on && ticks++ % 1 == 0) { mBar.push(rss.toFloat(), cap.toFloat()); pGraph.push((stats?.optInt("players", 0) ?: 0).toFloat(), maxOf(max, 1).toFloat()) }
        val up = stats?.optInt("uptime_s", 0) ?: 0
        uVal.text = if (on) "%d:%02d".format(up / 3600, up % 3600 / 60) else "0:00"; 
        btn.text = if (want || on) "Stop server" else "Start server"
        val f = File(filesDir, "world/server.log"); if (logCard.visibility == View.VISIBLE) logv.text = if (f.exists()) f.readLines().takeLast(18).joinToString("\n") else ""
    }

    private val tick = object : Runnable { override fun run() { refresh(); poll(); h.postDelayed(this, 2000) } }
    override fun onResume() { super.onResume(); tick.run() }
    override fun onPause() { super.onPause(); h.removeCallbacks(tick) }
}
