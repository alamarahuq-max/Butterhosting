"use strict";
/* Butter web UI: Overview, Servers, Local, Backup, Network, System, Settings pages and shared server blocks. */
const P = B.pages;
const dockerNote = () => { const d = B.S.docker || {}; return d.installed && d.running ? "" : `<div class="notice warn">${ic("warn")}<div><b>${d.installed ? "Docker is installed but not running." : "Docker is not installed."}</b> Servers run inside Docker. <a href="#setup">Run setup</a> or open <a href="#settings">Settings</a> to see how to fix it.</div></div>`; };
const empty = (t, sub, act) => `<div class="empty"><p><b>${t}</b></p>${sub ? `<p class="k">${sub}</p>` : ""}${act || ""}</div>`;
B.empty = empty;
const jt = (s) => (s.type === "java" ? { paper: "Paper", vanilla: "Vanilla", fabric: "Fabric", forge: "Forge" }[s.flavor] || "Java" : "Bedrock") + (s.version && s.version !== "LATEST" ? " " + s.version : "");
B.jt = jt;
const ctlBtns = (s, sm) => { const on = s.state === "running", c = sm ? " sm" : "";
  return (on ? `<button class="btn${c}" data-do="ctl" data-c="stop" data-n="${s.name}">${ic("stop")}Stop</button><button class="btn${c}" data-do="ctl" data-c="restart" data-n="${s.name}">${ic("restart")}Restart</button>` : `<button class="btn p${c}" data-do="ctl" data-c="start" data-n="${s.name}">${ic("play")}Start</button>`); };
B.ctlBtns = ctlBtns;

/* ---------- shared server blocks (used by Local and the server detail page) ---------- */
B.crackedSw = (s) => sw({ attrs: `data-a="cracked" data-n="${s.name}"`, on: s.cracked, label: "Cracked mode", hint: "Let players without a paid Minecraft account join. This turns off Mojang login checks, so anyone can pretend to be anyone: use it with a whitelist." });
B.pluginBlock = (s, flavor) => { const word = flavor === "fabric" || flavor === "forge" ? "mods" : "plugins";
  if (flavor === "vanilla") return `<p class="k">Vanilla servers cannot load plugins or mods. Switch to Paper (plugins) or Fabric/Forge (mods) under Version.</p>`;
  return `<div id="pg-${s.name}" class="k">loading...</div>
  <div class="row" style="margin-top:10px"><input id="pu-${s.name}" placeholder="direct .jar link (Modrinth, Hangar, GitHub)" aria-label="Direct .jar link" style="flex:1;min-width:200px"><button class="btn p" data-do="plugin" data-n="${s.name}">${ic("link")}Add from link</button></div>
  <div class="row" style="margin-top:10px"><label class="btn p filebtn">${ic("upload")}Upload .jar from this device<input type="file" accept=".jar" multiple data-up="${s.name}" hidden></label><span class="k" id="upm-${s.name}" role="status"></span></div>
  <p class="k" style="margin-top:8px">Adding or removing ${word} restarts the server.</p>`; };
B.fillPlayers = async (s) => {
  const e = document.getElementById("pl-" + s.name); if (!e) return;
  if (s.state !== "running") { e.innerHTML = "Start the server to see players."; return; }
  const r = await api("a=players&n=" + s.name), e2 = document.getElementById("pl-" + s.name); if (!e2) return;
  e2.innerHTML = r.ok ? (r.players.length ? r.players.map((p) => `<span class="chip">${ic("user")}${esc(p)}<button class="btn sm" data-do="pl" data-c="kick" data-n="${s.name}" data-p="${esc(p)}">${ic("claw")}Kick</button><button class="btn sm" data-do="pl" data-c="op" data-n="${s.name}" data-p="${esc(p)}">${ic("crown")}Op</button><button class="btn sm d" data-do="pl" data-c="ban" data-n="${s.name}" data-p="${esc(p)}">${ic("fang")}Ban</button></span>`).join("") : "Nobody is online.") : esc(r.error);
};
B.fillPlugins = async (s) => {
  const r = await api("a=plugins&n=" + s.name), f = document.getElementById("pg-" + s.name); if (!f) return;
  f.innerHTML = r.ok ? (r.plugins.length ? r.plugins.map((x) => `<span class="chip">${ic("fern")}${esc(x)}<button class="btn sm d" data-do="rmplugin" data-n="${s.name}" data-f="${esc(x)}">Remove</button></span>`).join("") : "None installed yet.") : esc(r.error);
};
const after = async () => { await B.tick(); };
B.ACT.ctl = async (t) => { const r = await api(`a=${t.dataset.c}&n=${t.dataset.n}`); if (!r.ok) toast(r.error, 1); await after(); };
B.ACT.pl = async (t) => {
  if (t.dataset.c === "ban" && !(await ask({ title: "Ban " + t.dataset.p + "?", body: "They will not be able to join until you pardon them under Players.", ok: "Ban", danger: 1 }))) return;
  const r = await api(`a=${t.dataset.c}&n=${t.dataset.n}&p=${enc(t.dataset.p)}`); toast(r.ok ? t.dataset.p + ": " + t.dataset.c + " done" : r.error, !r.ok); await after();
};
B.ACT.rmplugin = async (t) => { const r = await api(`a=rmplugin&n=${t.dataset.n}&f=${enc(t.dataset.f)}`); toast(r.ok ? "Removed " + t.dataset.f + ". Restart the server to apply." : r.error, !r.ok); const s = B.S.servers.find((x) => x.name === t.dataset.n); if (s) B.fillPlugins(s); };
B.ACT.plugin = async (t) => { const u = document.getElementById("pu-" + t.dataset.n).value.trim(); const r = await api(`a=plugin&n=${t.dataset.n}&url=${enc(u)}`); toast(r.ok ? "Added " + r.file + ". The server is restarting." : r.error, !r.ok); const s = B.S.servers.find((x) => x.name === t.dataset.n); if (s && r.ok) B.fillPlugins(s); await after(); };
B.ACT.share = async (t) => { const r = await api(`a=${t.dataset.c}&n=${t.dataset.n}`); toast(r.ok ? (t.dataset.c === "share" ? "Internet link ready" : "Internet link turned off") : r.error, !r.ok); await after(); if (B.cur.page === "server" && B.server) B.server.refreshHead(); };
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.up) {
    const n = t.dataset.up, m = document.getElementById("upm-" + n);
    for (const f of t.files) { m.textContent = "Uploading " + f.name + "..."; const r = await api(`a=upload&n=${n}&f=${enc(f.name.replace(/[^A-Za-z0-9._-]/g, "_"))}`, f); m.textContent = r.ok ? "Added " + r.file + ". The server is restarting." : r.error; if (!r.ok) toast(r.error, 1); }
    t.value = ""; const s = B.S.servers.find((x) => x.name === n); if (s) B.fillPlugins(s); await after();
  }
  if (t.dataset && t.dataset.a === "cracked") {
    const r = await api(`a=cracked&n=${t.dataset.n}&v=${t.checked ? 1 : 0}`);
    if (!r.ok) { toast(r.error, 1); t.checked = !t.checked; } else toast((r.cracked ? "Cracked mode ON" : "Cracked mode OFF") + ". The server is restarting.");
    await after();
  }
});

/* ---------- world slots (Minecraft world-select look) + hotbar memory meter ---------- */
const PIX = { paper: ["#f4e9b8", "#ffd23f", "#c9a227"], vanilla: ["#7cbf4f", "#5a9a35", "#8b5a2b"], fabric: ["#d9c4a0", "#b89b6b", "#7a6a4a"], forge: ["#8a8f98", "#5f646e", "#e5762f"], bedrock: ["#6b6f78", "#4a4d55", "#2f3138"] };
const hash = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const avatar = (s) => { const pal = PIX[s.type === "bedrock" ? "bedrock" : s.flavor] || PIX.paper, ch = (String(s.name || "?").match(/[a-z0-9]/i) || ["?"])[0].toUpperCase();
  return `<svg class="avatar" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="${pal[1]}"/><rect y="26" width="40" height="14" fill="${pal[2]}" opacity=".35"/><text x="20" y="27" text-anchor="middle" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#1d1a3a">${ch}</text></svg>`; };
B.avatar = avatar;
const hotbar = () => { const m = B.S.mem, N = 20, os = Math.round(m.os / m.total * N), sv = Math.max(m.servers > 0 ? 1 : 0, Math.round(m.servers / m.total * N));
  return `<div class="hotbar" role="img" aria-label="Memory: system ${gb(m.os)}, servers ${gb(m.servers)}, free ${gb(Math.max(0, m.avail))}">${Array.from({ length: N }, (_, i) => `<i class="${i < os ? "os" : i < os + sv ? "sv" : ""}"></i>`).join("")}</div>`; };
const slot = (s) => { const on = s.state === "running", a = addrList(s)[0];
  return `<article class="slot${on ? " on" : ""}"><a class="sav" href="#server/${s.name}" aria-label="Open ${esc(s.name)}">${avatar(s)}</a>
  <div class="smain"><a class="sname" href="#server/${s.name}">${esc(s.name)}</a><div class="smeta">${stBadge(s.state)}<span>${esc(jt(s))}</span>${s.players != null ? `<span>${s.players}${s.max_players ? "/" + s.max_players : ""} playing</span>` : ""}${on ? `<span>${gb(s.ram)}${s.mem_limit ? " of " + gb(s.mem_limit) : ""}</span>` : ""}</div>
  ${a ? `<div class="saddr"><code>${esc(a.v)}</code><button class="btn sm" type="button" data-do="copy" data-v="${esc(a.v)}" aria-label="Copy address">Copy</button></div>` : ""}</div>
  <div class="sacts">${ctlBtns(s)}<a class="btn" href="#server/${s.name}">${ic("gear")}Manage</a></div></article>`; };
const slots = (add) => `<div class="slots">${B.S.servers.length ? B.S.servers.map(slot).join("") : ""}${add ? `<button class="slot add" type="button" data-do="newsrv"><span class="sav" aria-hidden="true">+</span><span class="smain"><b class="sname">${B.S.servers.length ? "Add another server" : "Hatch your first server"}</b><span class="smeta"><span>Java, Bedrock, phones</span></span></span></button>` : ""}</div>`;
B.slots = slots;

/* ---------- Overview ---------- */
const memBar = () => { const m = B.S.mem, t = m.total, seg = [["OS", m.os, "var(--ind)"], ["Servers", m.servers, "var(--y)"], ["Worlds in RAM", m.worlds, "var(--ok)"]];
  return `<div class="bar" role="img" aria-label="Memory use">${seg.map((s) => `<i style="width:${s[1] / t * 100}%;background:${s[2]}"></i>`).join("")}</div><div class="leg">${seg.map((s) => `<span><b style="background:${s[2]}"></b>${s[0]} ${gb(s[1])}</span>`).join("")}<span><b style="background:var(--line2)"></b>Free ${gb(Math.max(0, m.avail))}</span></div>`; };
const advice = () => { const S = B.S, c = S.capacity, f = S.mem.avail, j = c.java_fits, b = c.bedrock_fits;
  return `${gb(f)} free. A Java server needs about ${gb(c.java_need)} (estimate), so ${j ? "it fits" : "<b>not safely</b>"}. A Bedrock server needs about ${gb(c.bedrock_need)} (estimate)${b ? " and fits" : ", which also does <b>not</b> fit safely"}. ${S.persist ? "" : "Live USB mode allows " + S.max_servers + " servers."}`; };
const miniRows = () => B.S.servers.length ? B.S.servers.map((s) => `<tr><td data-l="Name"><a href="#server/${s.name}"><b>${esc(s.name)}</b></a><div class="k">${esc(jt(s))}</div></td><td data-l="State">${stBadge(s.state)}</td><td data-l="Memory">${s.state === "running" ? gb(s.ram) : "-"}</td></tr>`).join("") : `<tr><td colspan="3">${empty("No servers yet", "Press + to hatch your first one.")}</td></tr>`;
const speed = (b) => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB/s" : b >= 1024 ? Math.round(b / 1024) + " KB/s" : Math.round(b) + " B/s";
const zringw = (pct, name) => { const v = Math.max(0, Math.min(100, pct || 0)); return `<div class="zring" role="img" aria-label="${name} ${Math.round(v)} percent"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="zt" cx="18" cy="18" r="15.9"/><circle class="zv${v > 90 ? " hot" : ""}" cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="${v.toFixed(1)} 100"/></svg><b>${Math.round(v)}%</b></div>`; };
/* Capacity planner. Rules of thumb, shown as estimates: a Java server needs about 1 GB plus 80 MB per player; a Bedrock server about 0.7 GB plus 25 MB per player. One server uses about one CPU core under load. */
const JBASE = 1024, JPER = 80, BBASE = 700, BPER = 25;
B.plan = () => { const S = B.S, m = S.mem, keep = (S.capacity && S.capacity.keep_free) || 300, room = Math.max(0, m.avail + m.servers - keep), cores = S.cores || 1, cap = S.max_servers || 99;
  const rows = [5, 10, 20, 40].map((pl) => { const ram = JBASE + JPER * pl, fit = Math.min(Math.floor(room / ram), cores, cap); return { pl, ram, fit }; });
  const one = Math.max(0, Math.floor((room - JBASE) / JPER)), bed = Math.max(0, Math.floor((room - BBASE) / BPER));
  return { room, rows, one, bed, cores, cap }; };
const planCard = () => { const q = B.plan(), S = B.S;
  return `<section class="card zplan" aria-label="What this machine can run"><h3>What this machine can run</h3>
  <p class="k" style="margin-top:-4px">${gb(q.room)} of memory can go to servers (${S.cores} CPU core${S.cores === 1 ? "" : "s"}${S.max_servers ? ", limit " + S.max_servers + " servers" : ""}). Estimates, not promises.</p>
  <table class="ztab"><thead><tr><th>Server size</th><th>Memory each</th><th>Fit at once</th></tr></thead><tbody>${q.rows.map((r) => `<tr><td data-l="Server size">${r.pl} players</td><td data-l="Memory each">${gb(r.ram)}</td><td data-l="Fit at once"><b>${r.fit}</b></td></tr>`).join("")}</tbody></table>
  <p class="k">One Java server alone could host about <b>${q.one}</b> players. One Bedrock server about <b>${q.bed}</b>. Java uses roughly 1 GB plus ${JPER} MB per player, Bedrock roughly 0.7 GB plus ${BPER} MB per player.</p></section>`; };
const zserver = (s) => { const on = s.state === "running", ws = (B.S.world_sizes || {})[s.name];
  return `<a class="zapp${on ? " on" : ""}" href="#server/${s.name}" aria-label="Open ${esc(s.name)}, ${on ? "running" : "stopped"}">${avatar(s)}<b class="zn">${esc(s.name)}</b><span class="k">${on ? (s.players != null ? s.players + " playing" : "running") : "stopped"}</span><span class="k">${on ? gb(s.ram) + " RAM" : esc(jt(s))}${ws != null ? " · " + gb(ws) + " world" : ""}</span></a>`; };
const greet = () => { const h = new Date().getHours(); return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
P.overview = {
  show() { this.live(true); if (!this.t) this.t = setInterval(() => { const c = document.getElementById("zclock"); if (c) c.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }, 10000); },
  live(force) {
    if (!force && B.typing()) return; const S = B.S, m = S.mem, run = S.servers.filter((s) => s.state === "running"), pl = S.servers.reduce((a, s) => a + (s.players || 0), 0);
    const used = m.total - m.avail, cpu = typeof S.cpu === "number" ? S.cpu : 0, d = S.disk || { total: 0, used: 0 }, dpct = d.total ? d.used / d.total * 100 : 0, now = new Date();
    B.setView(`${dockerNote()}
 <section class="zhero" aria-label="Welcome"><div><div class="zclock" id="zclock">${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div><div class="k">${now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</div></div>
  <p class="zgreet">${greet()}. ${S.servers.length ? `${run.length} of ${S.servers.length} server${S.servers.length === 1 ? "" : "s"} running${pl ? `, ${pl} playing` : ""}.` : "No servers yet. Make your first one below."}</p></section>
 <section class="zw" aria-label="This machine">
  <div class="card zwid">${zringw(cpu, "CPU")}<div><div class="zl">CPU</div><div class="zv2">${Math.round(cpu)}%</div><div class="k">${S.cores} core${S.cores === 1 ? "" : "s"}${S.temp != null ? " · " + Math.round(S.temp) + "°C" : ""}</div></div></div>
  <div class="card zwid">${zringw(used / m.total * 100, "Memory")}<div><div class="zl">Memory</div><div class="zv2">${gb(used)}</div><div class="k">of ${gb(m.total)} · ${gb(Math.max(0, m.avail))} free</div></div></div>
  <div class="card zwid">${zringw(dpct, "Storage")}<div><div class="zl">${d.ram ? "Storage (RAM)" : "Storage"}</div><div class="zv2">${gb(d.used)}</div><div class="k">of ${gb(d.total)} · ${d.ram ? "lost at power off" : "kept on disk"}</div></div></div>
  <div class="card zwid zwnet"><div><div class="zl">Network</div><div class="znet"><span aria-label="download">↓ ${speed(S.rxps || 0)}</span><span aria-label="upload">↑ ${speed(S.txps || 0)}</span></div><div class="k">${esc(S.ip || "not connected")}</div></div></div>
 </section>
 <div class="row between zsec"><h2 class="sec" style="margin:0">Servers</h2><button class="btn p" type="button" data-do="newsrv">New server</button></div>
 <div class="zapps">${S.servers.map(zserver).join("")}<button class="zapp add" type="button" data-do="newsrv" aria-label="New server"><span class="sav" aria-hidden="true">+</span><b class="zn">New server</b></button></div>
 ${planCard()}`, force);
  } };

/* ---------- Servers ---------- */
const srvRows = () => B.S.servers.length ? B.S.servers.map((s) => { const on = s.state === "running", a = addrList(s)[0];
  return `<tr><td data-l="Name"><a href="#server/${s.name}"><b>${esc(s.name)}</b></a><div class="k">${esc(jt(s))}</div></td><td data-l="State">${stBadge(s.state)}</td><td data-l="Players">${s.players == null ? "-" : s.players + (s.max_players ? " / " + s.max_players : "")}</td><td data-l="Memory">${on ? gb(s.ram) + (s.mem_limit ? " / " + gb(s.mem_limit) : "") : "-"}</td><td data-l="CPU">${on ? s.cpu + "%" : "-"}</td><td data-l="Address">${a ? `<code>${esc(a.v)}</code>${s.type === "bedrock" ? " (UDP)" : ""}` : "-"}${s.join ? `<div class="k">internet: <b>${esc(s.join)}</b></div>` : ""}</td><td data-l="" class="acts">${ctlBtns(s, 1)}<a class="btn sm" href="#server/${s.name}">${ic("gear")}Manage</a><button class="btn sm d" data-do="del" data-n="${s.name}" aria-label="Delete ${esc(s.name)}">${ic("trash")}Delete</button></td></tr>`; }).join("") : `<tr><td colspan="7">${empty("No servers yet", "Create your first Minecraft server. It takes about a minute.", `<button class="btn p" data-do="newsrv">${ic("egg")}New server</button>`)}</td></tr>`;
B.ACT.newsrv = () => B.newDialog();
P.servers = {
  show() { this.live(true); },
  live(force) { if (!force && B.typing()) return;
    B.setView(`${dockerNote()}<div class="row between"><h2 class="sec" style="margin:0">All worlds</h2></div>${slots(true)}<p class="adv k">${advice()}</p>`, force); } };

/* ---------- Local (players, plugins, sharing, per server) ---------- */
P.local = {
  show() { this.live(true); },
  live(force) {
    if (!force && B.typing()) return; const S = B.S;
    const h = `<div class="card"><h3>${ic("footprint")}Local</h3><p class="k" style="margin:0">Manage the servers running on this machine: players, plugins and sharing. Only people on this network can open this page. For everything else open a server under <a href="#servers">Servers</a>.</p></div>` +
      (S.servers.length ? S.servers.map((s) => `<div class="card" style="margin-top:14px"><h3>${esc(s.name)} ${stBadge(s.state)}</h3><div class="k">${s.type === "java" ? "Java (" + esc(jt(s)) + ")" : "Bedrock"} · network ${esc(S.ip)}:${s.port || "?"}${s.join ? " · internet <b>" + esc(s.join) + "</b>" : ""}</div>
 ${s.type === "java" ? `${s.bedrock_port ? `<p class="k" style="margin-top:8px">Phones &amp; consoles (Bedrock): add server <b>${esc(S.ip)}</b> port <b>${s.bedrock_port}</b></p>` : ""}<div class="row" style="margin-top:10px">${s.join ? `<button class="btn" data-do="share" data-c="unshare" data-n="${s.name}">Turn off internet link</button>` : `<button class="btn p" data-do="share" data-c="share" data-n="${s.name}" ${s.state === "running" ? "" : "disabled"}>${ic("globe")}Get a free internet link</button>`}<a class="btn" href="#server/${s.name}">${ic("gear")}Manage</a></div>
 <h4>${ic("footprint")}Players</h4><div id="pl-${s.name}" class="k">${s.state === "running" ? "loading..." : "Start the server to see players."}</div>
 <div class="row" style="margin-top:10px">${B.crackedSw(s)}</div><h4>${ic("fern")}Mods &amp; plugins</h4>${B.pluginBlock(s, s.flavor)}` : `<p class="k">Bedrock servers share by local network only.</p><div class="row"><a class="btn" href="#server/${s.name}">${ic("gear")}Manage</a></div>`}</div>`).join("") : `<div class="card" style="margin-top:14px">${empty("No servers yet", "Press + to make one.")}</div>`);
    const ch = B.setView(h, force); if (ch || force) for (const s of S.servers.filter((x) => x.type === "java")) { if (s.state === "running") B.fillPlayers(s); if (s.flavor !== "vanilla") B.fillPlugins(s); } else for (const s of S.servers.filter((x) => x.type === "java" && x.state === "running")) B.fillPlayers(s);
  } };

/* ---------- Backup, Network, System ---------- */
P.backup = {
  show() { this.live(true); },
  live(force) { if (!force && B.typing()) return; const S = B.S, m = S.mem, bk = S.backup || {};
    B.setView(`<div class="card"><h3>${ic("fossil")}Backup</h3><div class="big" style="color:${S.persist ? "var(--ok)" : "var(--warn)"}">${S.persist ? "USB volume found" : "No BUTTER volume"}</div><p>${S.persist ? "Worlds are copied to the USB every 5 minutes and when you shut down. A sudden power cut can lose up to 5 minutes." : "Everything is in RAM only and will be lost at power off. Make an ext4 partition labelled BUTTER on your USB stick and reboot."}</p><p class="k">Last backup: ${esc(bk.last || "none yet")}</p><p class="k">Worlds in RAM: ${gb(m.worlds)}</p></div>
 <div class="card" style="margin-top:14px"><h3>${ic("fossil")}Per-server backups</h3>${S.servers.length ? `<ul class="plain">${S.servers.map((s) => `<li><a href="#server/${s.name}/backups"><b>${esc(s.name)}</b></a> <span class="k">back up, restore, download and schedule</span></li>`).join("")}</ul>` : `<p class="k">No servers yet.</p>`}</div>`, force); } };
P.network = {
  W: { nets: null, busy: false, err: "" },
  async show() { this.live(true); if (B.S.app) return; const r = await api("a=netstatus"); if (r.ok) { this.N = r; this.live(true); } if (r.wifi_adapter) this.scan(); },
  async scan() { const W = this.W; if (W.busy) return; W.busy = true; W.err = ""; this.live(true); const r = await api("a=wifiscan"); W.busy = false; if (r.ok) W.nets = r.networks; else W.err = r.error || "Could not scan."; if (B.cur.page === "network") this.live(true); },
  live(force) { if (!force && B.typing()) return; const S = B.S, N = this.N || {}, W = this.W;
    if (S.app) { B.setView(`<div class="card"><h3>${ic("globe")}Network</h3><p>This app uses your computer's own network. Friends on your Wi-Fi join at <b>${esc(S.ip || "...")}</b>. For friends elsewhere, turn on the internet link on a server.</p></div>`, force); return; }
    const state = N.ssid ? `Connected to <b>${esc(N.ssid)}</b>` : N.wired ? "Connected by cable" : S.ip ? "Connected" : "Not connected";
    const wifi = N.wifi_adapter === false ? `<p class="k">No Wi-Fi adapter found. Plug one into a USB port on the back of the machine, or use a network cable. Nothing else to set up.</p>`
      : `<h4>Wi-Fi</h4>${W.err ? `<div class="msg err">${esc(W.err)}</div>` : ""}<ul class="plain nets">${(W.nets || []).map((n) => `<li><button class="btn" data-do="wifi-pick" data-s="${esc(n.ssid)}" data-sec="${n.security}">${ic("globe")}${esc(n.ssid)}<span class="k"> ${n.security === "open" ? "open" : "password"}</span></button></li>`).join("") || `<li class="k">${W.busy ? "Looking for networks..." : "No networks found."}</li>`}</ul>
      <div id="wf-form" hidden class="stack"><b id="wf-name"></b><label class="fld" id="wf-pl">Password<input id="wf-pass" type="password" autocomplete="off"></label><div class="row"><button class="btn p" data-do="wifi-join">Connect</button><button class="btn" data-do="wifi-scan">Search again</button>${N.saved ? `<button class="btn" data-do="wifi-forget">Forget saved network</button>` : ""}</div><div id="wf-msg" class="k" role="status"></div></div>
      ${W.nets && W.nets.length ? "" : `<button class="btn" data-do="wifi-scan">Search again</button>`}`;
    B.setView(`<div class="card"><h3>${ic("globe")}Network</h3><div class="big">${state}</div><p class="k">Address: ${esc(S.ip || "none yet")}. A cable connects by itself. Wi-Fi adapters are found automatically; pick your network once and it reconnects on every start.</p>${wifi}</div>`, force); } };
B.ACT["wifi-pick"] = (t) => { const f = $("#wf-form"); f.hidden = false; $("#wf-name").textContent = t.dataset.s; f.dataset.s = t.dataset.s; $("#wf-pl").hidden = t.dataset.sec === "open"; $("#wf-msg").textContent = ""; const i = $("#wf-pass"); i.value = ""; if (t.dataset.sec !== "open") i.focus(); };
B.ACT["wifi-scan"] = () => P.network.scan();
B.ACT["wifi-join"] = async (t) => { const f = $("#wf-form"), m = $("#wf-msg"); t.disabled = true; m.textContent = "Connecting... this can take 20 seconds."; const r = await api(`a=wifijoin&ssid=${enc(f.dataset.s)}&pass=${enc($("#wf-pass").value)}`); t.disabled = false; if (r.ok) { toast("Connected to " + f.dataset.s); const n = await api("a=netstatus"); if (n.ok) P.network.N = n; P.network.live(true); } else m.textContent = r.error || "Could not connect."; };
B.ACT["wifi-forget"] = async () => { await api("a=wififorget"); const n = await api("a=netstatus"); if (n.ok) P.network.N = n; toast("Forgot the saved network"); P.network.live(true); };
P.system = {
  show() { this.live(true); },
  live(force) { if (!force && B.typing()) return; const S = B.S, m = S.mem;
    B.setView(`<div class="card"><h3>${ic("volcano")}System</h3><dl class="kv"><dt>Kernel</dt><dd>${esc(S.kernel)}</dd><dt>Container engine</dt><dd>${esc(S.engine)}${S.docker && S.docker.version ? " · Docker " + esc(S.docker.version) : ""}</dd><dt>Load</dt><dd>${esc(S.load)}</dd><dt>Temperature</dt><dd>${S.temp == null ? "not available" : S.temp + " °C"}</dd><dt>Memory</dt><dd>${gb(m.total)} total${S.web_rss_mb != null ? " · web agent " + S.web_rss_mb + " MB" + (S.limit_web_mb ? " (limit " + S.limit_web_mb + " MB)" : "") : ""}</dd><dt>Platform</dt><dd>${esc(S.platform || "")}</dd></dl></div>`, force); } };

/* ---------- Commercial card (also used for status in the wizard) ---------- */
const coBadge = (s) => `<span class="st ${s === "online" ? "" : s === "registering" ? "busy" : s === "off" ? "off" : "bad"}">${esc(s || "off")}</span>`;
B.coStatus = (c) => `<dl class="kv"><dt>State</dt><dd>${coBadge(c.state)}</dd>${c.error ? `<dt>Problem</dt><dd class="err">${esc(c.error)}</dd>` : ""}<dt>Node id</dt><dd>${c.node_id ? `<code id="co-node">${esc(c.node_id)}</code> <button class="btn sm" data-do="copyid" data-id="co-node">${ic("copy")}Copy</button>` : "not registered yet"}</dd><dt>Last heartbeat</dt><dd>${c.last_heartbeat ? esc(new Date(c.last_heartbeat > 1e11 ? c.last_heartbeat : c.last_heartbeat * 1000).toLocaleString()) : "never"}</dd><dt>Earned</dt><dd><b>$${(+c.earned_usd || 0).toFixed(2)}</b> <span class="k">pending $${(+c.pending_usd || 0).toFixed(2)}</span></dd>${c.verification ? `<dt>Verifications today</dt><dd><b>${(+c.verification.verifications_today || 0).toLocaleString()}</b> passed${c.verification.failed_today ? ` <span class="k">${c.verification.failed_today} failed</span>` : ""}</dd><dt>Right now</dt><dd>${c.verification.attested ? "identity confirmed" : `<span class="err">identity check not answered yet</span>`} · ${c.verification.verified_servers || 0} server${c.verification.verified_servers === 1 ? "" : "s"} verified</dd>` : ""}</dl>
 <h4>Customer servers on this machine</h4>${c.hosted && c.hosted.length ? `<table class="rt"><thead><tr><th>Server</th><th>Owner</th><th>State</th><th>Verified</th></tr></thead><tbody>${c.hosted.map((h) => { const k = ((c.verification && c.verification.checks) || []).find((x) => x.name === h.name); return `<tr><td data-l="Server">${esc(h.name)}</td><td data-l="Owner">${esc(h.owner)}</td><td data-l="State">${stBadge(h.state)}</td><td data-l="Verified">${k ? (k.ok ? `yes${k.latency_ms != null ? ` <span class="k">${k.latency_ms} ms</span>` : ""}` : `<span class="err">no: ${esc(k.error || "")}</span>`) : `<span class="k">waiting</span>`}</td></tr>`; }).join("")}</tbody></table>` : `<p class="k">None. Customer servers are only placed here when the ButterHosting site assigns them.</p>`}`;
B.coNote = `<div class="notice">${ic("info")}<div><b>How you earn:</b> you are credited only for time the network has <b>verified</b>. Every minute it sends your machine a fresh challenge and connects to each customer server through its internet link to check that it really answers. Passed checks count as hosted time, failed ones earn nothing. Each day the pool is split by verified server-hours and paid in USDC to your wallet. Payouts are still sent by hand in batches, and customer servers only arrive when the ButterHosting site assigns them. You can turn this off any time.</div></div>`;
B.coMaxRam = () => { const t = (B.HI && B.HI.mem_total_mb) || (B.S && B.S.mem.total) || 4096; return Math.max(1024, Math.floor(t * 0.9 / 256) * 256); };
B.coForm = (v) => `<div class="stack">${sw({ attrs: 'id="co-en"', on: v.enabled, label: "Host commercially for ButterHosting", hint: "Rent out spare capacity of this machine to other people's servers and earn." })}
 <label class="fld">RAM to share <output id="co-ramv" class="k">${gb(v.ram_share_mb)}</output><input id="co-ram" type="range" min="512" max="${B.coMaxRam()}" step="256" value="${clamp(v.ram_share_mb, 512, B.coMaxRam())}" data-out="co-ramv" data-fmt="gb"></label>
 <label class="fld">Max customer servers<input id="co-max" type="number" min="1" max="50" value="${v.max_servers || 2}" style="max-width:120px"></label>
 <label class="fld">Payout wallet (USDC, EVM address, optional)<input id="co-wal" value="${esc(v.wallet || "")}" placeholder="0x..." autocomplete="off" spellcheck="false" aria-describedby="co-walh"></label><div class="k" id="co-walh">Leave empty to set it later. Must look like 0x followed by 40 hex characters.</div><div class="msg err" id="co-err" role="alert"></div></div>`;
B.coRead = () => { const w = $("#co-wal").value.trim(), e = $("#co-err"); e.textContent = ""; if (w && !WALLET_RE.test(w)) { e.textContent = "That wallet address does not look right (0x and 40 hex characters)."; $("#co-wal").focus(); return null; }
  return { enabled: $("#co-en").checked, ram_share_mb: +$("#co-ram").value, max_servers: clamp(parseInt($("#co-max").value, 10) || 1, 1, 50), wallet: w }; };

/* ---------- Settings ---------- */
const flavName = { paper: "Paper (recommended)", vanilla: "Vanilla", fabric: "Fabric", forge: "Forge" };
let CO = null;
P.settings = {
  async show() {
    const [cfg, co, dk, hi] = await Promise.all([B.loadCfg(), api("a=commercial"), api("a=docker"), B.loadHI()]); CO = co.ok ? co : { state: "off" }; B.DK = dk.ok ? dk : null;
    const c = cfg || {}, th = B.theme(), ccfg = c.commercial || {};
    B.setView(`<div class="grid g2s">
<div class="stack">
<section class="card"><h3>${ic("nest")}This machine</h3><label class="fld">Machine name<input id="s-name" value="${esc(c.machine_name || "")}" maxlength="40" placeholder="butter-box"></label><div class="row" style="margin-top:10px"><button class="btn p" data-do="saveName">${ic("save")}Save name</button></div></section>
<section class="card"><h3>${ic("egg")}Defaults for new servers</h3><div class="fld">Software</div><div class="seg" role="radiogroup" aria-label="Default software">${["paper", "vanilla", "fabric", "forge"].map((f) => `<label><input type="radio" name="s-fl" value="${f}" ${(c.default_flavor || "paper") === f ? "checked" : ""}><span>${flavName[f]}</span></label>`).join("")}</div>
<label class="fld">Memory <output id="s-memv" class="k">${gb(c.default_mem || 1536)}</output><input id="s-mem" type="range" min="1024" max="${Math.min(16384, B.coMaxRam())}" step="256" value="${c.default_mem || 1536}" data-out="s-memv" data-fmt="gb"></label>
<div style="margin-top:10px">${sw({ attrs: 'id="s-share"', on: c.share_default === "internet", label: "Free internet link by default", hint: "New Java servers get a join link that works from anywhere." })}</div><div class="row" style="margin-top:12px"><button class="btn p" data-do="saveDefaults">${ic("save")}Save defaults</button></div></section>
<section class="card"><h3>${ic("palette")}Appearance</h3><div class="fld">Theme</div><div class="tiles" role="radiogroup" aria-label="Theme">${B.THEMES.map((t) => `<label class="tile"><input type="radio" name="s-th" value="${t[0]}" ${th === t[0] ? "checked" : ""}><span class="swatch th-${t[0]}" aria-hidden="true"><i></i><i></i><i></i></span><b>${t[1]}</b><small>${t[2]}</small></label>`).join("")}</div></section>
</div><div class="stack">
<section class="card"><h3>${ic("heartbeat")}Docker</h3><div id="s-dock">${this.dock()}</div><div class="row" style="margin-top:10px"><button class="btn" data-do="recheck">${ic("restart")}Re-check</button></div></section>
<section class="card" id="s-co"><h3>${ic("coin")}Host commercially for ButterHosting</h3>${B.coNote}<div style="margin-top:12px">${B.coForm({ enabled: !!ccfg.enabled || CO.enabled, ram_share_mb: CO.ram_share_mb || ccfg.ram_share_mb || 2048, max_servers: CO.max_servers || ccfg.max_servers || 2, wallet: CO.wallet || ccfg.wallet || "" })}</div><div class="row" style="margin-top:12px"><button class="btn p" data-do="saveCo">${ic("save")}Save</button></div><div id="co-stat" style="margin-top:12px">${B.coStatus(CO)}</div></section>
<section class="card"><h3>${ic("egg")}Setup</h3><p class="k" style="margin-top:0">Walk through the first-run guide again: name, machine check, mode and a first server.</p><a class="btn" href="#setup">${ic("play")}Run setup again</a></section>
<section class="card"><h3>${ic("volcano")}This machine</h3><dl class="kv"><dt>Kernel</dt><dd>${esc(B.S.kernel || "")}</dd><dt>Container engine</dt><dd>${esc(B.S.engine || "")}${B.S.docker && B.S.docker.version ? " · Docker " + esc(B.S.docker.version) : ""}</dd><dt>Temperature</dt><dd>${B.S.temp == null ? "not available" : B.S.temp + " °C"}</dd><dt>Memory</dt><dd>${gb(B.S.mem.total)} total</dd></dl></section>
<section class="card"><h3>${ic("info")}About</h3><div class="about"><div><b>Butter</b> ${B.S.app ? "app" : "Os"}<div class="k">Minecraft server hosting for your own machine. ${esc(B.S.platform || "")}${B.DK && B.DK.version ? " · Docker " + esc(B.DK.version) : ""}</div><div class="k">Part of ButterHosting.</div></div></div></section>
</div></div>`, true);
  },
  dock() { const d = B.DK || {}; return `<dl class="kv"><dt>Installed</dt><dd>${d.installed ? `${ic("check")}yes` : `${ic("warn")}no`}</dd><dt>Running</dt><dd>${d.running ? `${ic("check")}yes` : `${ic("warn")}no`}</dd>${d.version ? `<dt>Version</dt><dd>${esc(d.version)}</dd>` : ""}</dl>` + (!d.installed && d.install_hint ? `<p class="k">Install Docker:</p><pre id="s-hint" class="sel">${esc(d.install_hint)}</pre><button class="btn sm" data-do="copyid" data-id="s-hint">${ic("copy")}Copy</button>` : d.installed && !d.running ? `<p class="k">Start Docker Desktop (or the docker service), then press Re-check.</p>` : ""); },
  async live() { if (B.typing()) { /* keep forms */ }
    const r = await api("a=commercial"); if (r.ok && $("#co-stat")) { CO = r; const h = B.coStatus(r); if ($("#co-stat").dataset.h !== h) { $("#co-stat").innerHTML = h; $("#co-stat").dataset.h = h; } } } };
B.ACT.saveName = async () => { const v = $("#s-name").value.trim(); if (!v) return toast("Give the machine a name", 1); const r = await api("a=setconfig", { machine_name: v }); toast(r.ok ? "Saved" : r.error, !r.ok); if (r.ok) { B.CFG = r.config; await B.tick(); } };
B.ACT.saveDefaults = async () => { const f = ($("input[name=s-fl]:checked") || {}).value || "paper"; const r = await api("a=setconfig", { default_flavor: f, default_mem: +$("#s-mem").value, share_default: $("#s-share").checked ? "internet" : "none" }); toast(r.ok ? "Defaults saved" : r.error, !r.ok); if (r.ok) B.CFG = r.config; };
B.ACT.recheck = async () => { const d = await api("a=docker"); if (d.ok) { B.DK = d; $("#s-dock").innerHTML = P.settings.dock(); } await B.tick(); };
B.ACT.saveCo = async () => { const v = B.coRead(); if (!v) return; const r = await api("a=setcommercial", v); if (!r.ok) { $("#co-err").textContent = r.error; return; } CO = r; $("#co-stat").innerHTML = B.coStatus(r); toast(r.enabled ? "Commercial hosting is on" : "Commercial hosting is off"); await B.loadCfg(); };
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "s-th") B.setTheme(t.value, true);
});
