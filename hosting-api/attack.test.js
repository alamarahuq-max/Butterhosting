// Red-team: try to EARN WITHOUT REALLY HOSTING against the real nodes.js / payouts.js code. Each attack prints WORKS or BLOCKED.
// Run before changing anything in verification: node attack.test.js   (exit code 1 if any attack still works)
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const f = require("./failover"), V = require("./verify");
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const results = [], KNOWN = new Set(["A"]); // A cannot be stopped by probes alone: a program that imitates the ping is, from outside, a server. It is made worthless by the price cap (I), not blocked.
const report = (name, works, note) => { results.push({ name, works: works && !KNOWN.has(name.split(" ")[0]) }); console.log((works ? (KNOWN.has(name.split(" ")[0]) ? "LIMIT   " : "WORKS   ") : "BLOCKED ") + name + (note ? "  (" + note + ")" : "")); };

async function mk(o = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atk-")); let t = Date.UTC(2026, 10, 16, 10, 0, 0);
  const net = {}; // address -> function(handshakeHost) => motd | null   (what the "internet" answers when the network probes)
  const probe = async (addr) => { const fn = net[addr]; const m = fn ? fn() : null; return m == null ? { ok: false, error: "ECONNREFUSED" } : { ok: true, motd: m, players: 0, latency_ms: 20 }; };
  const N = require("./nodes")(f._fsStore(dir), () => t, { probe, ramp: 0, ...o });
  return { N, net, dir, now: () => t, adv: (ms) => { t += ms; } };
}
async function enroll(E, id, extra = {}) {
  const r = await E.N.enroll({ id, ram_share_mb: 4096, max_servers: 6, wallet: "0x" + "b".repeat(40), ...extra });
  return { id, secret: r.secret, hash: sha(r.secret), chal: null };
}
async function beat(E, n, o = {}) {
  const b = { id: n.id, secret: n.secret, active: true, servers: 0, free_mb: 8000, ...o }; if (n.chal) b.proof = V.proof(n.hash, n.chal);
  E.adv(o.gap || 60000); const x = await E.N.heartbeat(b); if (x.challenge) n.chal = x.challenge; return x;
}
const place = (E, name) => E.N.place({ name, owner: "u", flavor: "paper", version: "LATEST", mem: 1024 });

(async () => {
  // A. FAKE RESPONDER: no Minecraft at all, just a tiny socket that answers the ping with the canary the network handed us.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa1"); await beat(E, n); await place(E, "cust-a");
    let r = await beat(E, n); const c = r.work[0].canary; E.net["evil.example:25565"] = () => "x " + c;
    for (let i = 0; i < 10; i++) r = await beat(E, n, { servers: 1, addrs: { "cust-a": "evil.example:25565" } });
    report("A  fake ping responder (no Minecraft running) earns hours", r.today_server_hours > 0.1, r.today_server_hours + " server-hours"); }

  // B. ONE responder, SIX customer servers: the same address for every name, MOTD carries every canary.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa2"); await beat(E, n); for (let i = 0; i < 6; i++) await place(E, "c" + i);
    let r = await beat(E, n); const all = r.work.map((w) => w.canary).join(" "); E.net["evil.example:25565"] = () => all; const a = {}; r.work.forEach((w) => (a[w.name] = "evil.example:25565"));
    for (let i = 0; i < 10; i++) r = await beat(E, n, { servers: 6, addrs: a });
    report("B  one responder answers for 6 customers (6x pay)", r.today_server_hours > 0.5, r.today_server_hours + " server-hours from " + r.verification.verified_servers + " verified"); }

  // C. TIMING: the server is OFF except for the second the network probes. Heartbeat every 3 min (just inside the challenge window), server up only at the probe.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa3"); await beat(E, n); await place(E, "cust-c"); let r = await beat(E, n); const c = r.work[0].canary;
    let up = false; E.net["home.example:25565"] = () => (up ? c : null);
    for (let i = 0; i < 10; i++) { up = true; r = await beat(E, n, { servers: 1, gap: 170000, addrs: { "cust-c": "home.example:25565" } }); up = false; await E.N.spot(); await E.N.spot(); await E.N.spot(); }
    const hrs = 10 * 170 / 3600; report("C  server up only at probe moments (3 min beats) earns the whole time", r.today_server_hours > hrs * 0.3, r.today_server_hours.toFixed(2) + "h credited for ~0 real uptime"); }

  // D. SYBIL + FAKE CAPACITY: 10 fake machines claim huge RAM / 50 slots; customers get placed on them.
  { const E = await mk({ ramp: 30 }); const ns = []; for (let i = 0; i < 10; i++) { const n = await enroll(E, ("d" + i).padStart(16, "0"), { ram_share_mb: 262144, max_servers: 50 }); await beat(E, n, { free_mb: 1e7, gap: 11000 }); ns.push(n); }
    const placed = {}; for (let i = 0; i < 40; i++) { const id = await place(E, "cust-d" + i); if (id) placed[id] = 1; }
    report("D  brand-new fake machines (never verified) are handed customer servers", Object.keys(placed).length > 0, Object.keys(placed).length + " fake nodes got customers");
    for (let k = 0; k < 31; k++) for (const n of ns) await beat(E, n, { free_mb: 1e7, gap: 11000 }); let big = 0; for (let i = 0; i < 100; i++) if (await place(E, "late-" + i)) big++; const per = {}; for (const f of fs.readdirSync(E.dir).filter((x) => x.startsWith("work-"))) per[f] = JSON.parse(fs.readFileSync(path.join(E.dir, f))).length; report("D2 one machine claiming 50 slots / 10 TB RAM takes more than 6 customers", Math.max(0, ...Object.values(per)) > 6, "most on one machine: " + Math.max(0, ...Object.values(per))); }

  // E. FAILING NODE KEEPS ITS CUSTOMERS: passes the challenge, fails every probe, work is never taken away.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa5"); await beat(E, n); await place(E, "cust-e"); let r;
    for (let i = 0; i < 30; i++) r = await beat(E, n, { servers: 1, addrs: {} });
    report("E  node that fails every check still holds the customer's server after 30 min", r.work.length === 1); }

  // F. PORT-SCAN ORACLE: the host picks any public address and reads back refused / timeout / not-MC from the network's IP.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa6"); await beat(E, n); await place(E, "cust-f"); await beat(E, n);
    const r = await beat(E, n, { servers: 1, addrs: { "cust-f": "victim.example:22222" } }); report("F  probe errors are echoed to the host (port-scan oracle)", /ECONNREFUSED|timeout|closed|not a Minecraft|refused/.test(r.verification.checks[0].error || ""), r.verification.checks[0].error); }

  // G. UNLIMITED ENROLL: how many node files can an anonymous caller create?
  { const E = await mk(); let ok = 0; for (let i = 0; i < 300; i++) { const x = await E.N.enroll({ id: crypto.randomBytes(8).toString("hex") }, "203.0.113.9"); if (x.ok) ok++; }
    report("G  unauthenticated enroll has no limit (disk / registry spam)", ok === 300, ok + "/300 accepted"); }

  // H. DOUBLE PAY RACE: a heartbeat that read the ledger before settle() ran writes its old copy back afterwards ("paid" undone).
  { const P = require("./payouts"); const dir = fs.mkdtempSync(path.join(os.tmpdir(), "race-")); const base = f._fsStore(dir); let t = Date.UTC(2026, 10, 16, 10, 0, 0);
    const L = P(base, () => t); const w = "0x" + "c".repeat(40);
    for (let i = 0; i < 3; i++) { await L.observe({ id: "h1", ts: t, active: true, verified: 1, wallet: w }); t += 60000; }
    const day = new Date(t).toISOString().slice(0, 10); const stale = JSON.parse(await base.get("ledger-h1.json"));
    const s1 = await L.settle(day, 5, { minUsd: 0.01 }); const paid1 = s1.payouts[0].pay_usd;
    stale.carry = Math.round(paid1 * 1e6); stale.paid = 0; await base.put("ledger-h1.json", JSON.stringify(stale));      // the late write
    t += 24 * 3600000; for (let i = 0; i < 3; i++) { await L.observe({ id: "h1", ts: t, active: true, verified: 1, wallet: w }); t += 60000; }
    const day2 = new Date(t - 60000).toISOString().slice(0, 10); const s2 = await L.settle(day2, 5, { minUsd: 0.01 });
    report("H  stale ledger write after settle makes the same money payable again", s2.payouts[0].pay_usd > paid1 + 1e-9, "day 1 paid " + paid1 + ", day 2 pays " + s2.payouts[0].pay_usd + " (should be the same)"); }

  // I. FAKE FARM DRAINS THE POOL: a lone fake machine is the only "host"; pool is $100, price cap is the defence.
  { const P = require("./payouts"); const dir = fs.mkdtempSync(path.join(os.tmpdir(), "farm-")); let t = Date.UTC(2026, 10, 16, 10, 0, 0); const L = P(f._fsStore(dir), () => t);
    for (let i = 0; i < 61; i++) { await L.observe({ id: "farm", active: true, verified: 6, wallet: "0x" + "d".repeat(40) }); t += 60000; }
    const r = await L.settle("2026-11-16", 100, { minUsd: 0.01, maxRateUsd: 0.05, feePct: 0 }); report("I  one fake machine (6 fake servers, 1 hour) takes the whole $100 pool", r.payouts[0].pay_usd > 1, "paid " + r.payouts[0].pay_usd + " for " + r.payouts[0].server_hours + " server-hours"); }

  // J. FLAKY HOST: a machine that is up half the time (answers the challenge, fails every other check) keeps earning full pay and customers.
  { const E = await mk(), n = await enroll(E, "aaaaaaaaaaaaaaa7"); await beat(E, n); await place(E, "cust-j"); let r = await beat(E, n); const c = r.work[0].canary; let up = true; E.net["flaky.example:25565"] = () => (up ? c : null);
    let sus = false, before = 0; for (let i = 0; i < 40; i++) { up = i % 2 === 0; r = await beat(E, n, { servers: 1, addrs: { "cust-j": "flaky.example:25565" } }); if (i === 20) before = r.today_server_hours; sus = sus || r.verification.suspended; }
    report("J  half-time server keeps full earnings and its customer", !sus && r.today_server_hours - before > 0.15, "suspended: " + sus + ", reputation " + r.verification.reputation); }

  const bad = results.filter((x) => x.works).length; console.log("\n" + bad + " of " + results.length + " attacks still work"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
