"use strict";
/* Paid-host network. Anyone can turn on "Host commercially" in ButterOS or the Butter app. The machine enrolls here, sends a heartbeat every minute,
   and is credited server-seconds in the payouts ledger (see payouts.js; no money moves in this proof of concept).
   Work: the site (or an admin) assigns customer servers to a node with assign(); the node fetches them in its heartbeat reply and runs them.
   A node's secret is shown to it once and only a hash is stored. */
const crypto = require("crypto");
const ledgerOf = require("./payouts"), V = require("./verify");
const ID = /^[a-f0-9]{16}$/, WALLET = /^0x[0-9a-fA-F]{40}$/;
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

const CREDIT_MAX_S = 90;      // one heartbeat can credit at most 90 s (they come every 60 s), so a few lucky seconds cannot pay for minutes
const FAIL_DROP = 10;         // checks in a row a server may fail (while the machine answers its challenge) before the customer is taken off it
// Reputation, the Storj audit score (github.com/storj/storj, docs/blueprints/audit-suspend.md): every check is an audit, v = +1 pass / -1 fail,
//   alpha = L*alpha + w*(1+v)/2,  beta = L*beta + w*(1-v)/2,  score = alpha/(alpha+beta).
// Below SUSPEND the machine is suspended (earns nothing, gets no new customers, checks continue so it can recover); back above RECOVER it is unsuspended;
// suspended for more than DQ_MS it is disqualified from its customers. Storj does not publish the numbers I use here (my own choice): L .95, w 1, start alpha 10 / beta 0 (so the minute a customer server takes to boot does not suspend anybody).
const LAMBDA = 0.95, W = 1, SUSPEND = 0.6, RECOVER = 0.7, DQ_MS = 24 * 3600000;
const GENERIC = "the network could not verify a ButterHosting server at that address";

module.exports = function nodes(store, now = () => Date.now(), opts = {}) {
  const probe = opts.probe || ((addr, name) => V.probe(addr, name, opts));
  const ramp = opts.ramp != null ? opts.ramp : 30;           // verified heartbeats a new machine needs before it is given any customer server
  const ledger = ledgerOf(store, now), key = (id) => "node-" + id + ".json", wkey = (id) => "work-" + id + ".json";
  const rl = new Map();       // tiny per-id rate limit: at most one heartbeat per 10 s
  const spots = new Map();    // id -> { name: { ok, total } }: surprise probes made by the network since the last heartbeat (memory only; losing them is harmless)
  const enrolls = new Map();  // ip -> enroll times (anonymous callers get a few per hour)
  async function load(id) { const s = await store.get(key(id)); return s ? JSON.parse(s) : null; }
  const n = (v, lo, hi, d) => { const x = parseInt(v, 10); return isNaN(x) ? d : Math.max(lo, Math.min(hi, x)); };
  const why = (r) => !r ? "no answer" : r.error === "bad address" || r.error === "address is not public" ? "address not allowed" : GENERIC; // never tell the host refused / timed out / open: that would be a port scanner
  // one probe of one customer server. `others` = the canaries of this machine's other customer servers (they must not show up here).
  async function check(rec, w, addr, others) {
    let r; try { r = addr ? await probe(addr, w.name) : { ok: false, error: "no join address reported" }; } catch (e) { r = { ok: false, error: "probe failed" }; }
    const motd = String((r && r.motd) || ""), mine = V.canary(rec.hash, w.name);
    const pass = !!(r && r.ok && motd.includes(mine) && !others.some((c) => motd.includes(c)));
    return { name: w.name, ok: pass, error: pass ? null : (addr ? why(r) : "no join address reported"), detail: pass ? null : (r && r.error) || (r && r.ok ? "canary missing or foreign canary present" : "no answer"), players: pass ? r.players | 0 : 0, latency_ms: pass ? r.latency_ms | 0 : null };
  }
  const canariesOf = (rec, list) => list.map((w) => V.canary(rec.hash, w.name));
  return {
    async enroll(b, ip) {
      if (!ID.test(b.id || "")) return { code: 400, error: "bad id" };
      if (ip) { const t = now(), l = (enrolls.get(ip) || []).filter((x) => t - x < 3600000); if (l.length >= (opts.enrollPerHour || 10)) return { code: 429, error: "too many new machines from this address, try again later" }; l.push(t); enrolls.set(ip, l); if (enrolls.size > 5000) enrolls.delete(enrolls.keys().next().value); }
      if ((await store.list("node-")).length >= (opts.maxNodes || 5000)) return { code: 503, error: "the network is full right now" };
      if (await load(b.id)) return { code: 409, error: "already enrolled (use your saved secret)" };
      const secret = crypto.randomBytes(24).toString("hex");
      const rec = { id: b.id, hash: sha(secret), created: now(), platform: String(b.platform || "").slice(0, 20), version: String(b.version || "").slice(0, 20), ram_share_mb: n(b.ram_share_mb, 512, 262144, 2048), max_servers: n(b.max_servers, 1, 50, 2), wallet: WALLET.test(b.wallet || "") ? b.wallet : null, last: 0, active: false, servers: 0, ok_beats: 0, strikes: 0 };
      await store.put(key(b.id), JSON.stringify(rec)); return { code: 200, ok: true, secret };
    },
    async heartbeat(b) {
      if (!ID.test(b.id || "")) return { code: 400, error: "bad id" };
      const rec = await load(b.id); if (!rec || sha(b.secret || "") !== rec.hash) return { code: 403, error: "unknown node or wrong secret" };
      const t = now(); if (rl.get(b.id) && t - rl.get(b.id) < 10000) return { code: 429, error: "slow down" }; rl.set(b.id, t);
      rec.last = t; rec.active = !!b.active; rec.servers = n(b.servers, 0, 50, 0); rec.free_mb = n(b.free_mb, 0, 1e7, 0);
      rec.ram_share_mb = n(b.ram_share_mb, 512, 262144, rec.ram_share_mb); rec.max_servers = n(b.max_servers, 1, 50, rec.max_servers);
      if (b.wallet !== undefined) rec.wallet = WALLET.test(b.wallet || "") ? b.wallet : null;
      // 1. challenge: did this heartbeat answer the number we sent last time (within 3 minutes)?
      const asked = !!(rec.chal && t - rec.chal.t <= 180000);
      const attested = asked && typeof b.proof === "string" && V.same(b.proof, V.proof(rec.hash, rec.chal.nonce));
      const prevAttested = !!rec.prev_ok;                       // time only counts when BOTH ends of the interval were attested
      rec.chal = { nonce: crypto.randomBytes(16).toString("hex"), t };
      // 2. probes: connect to every customer server this node runs and look for its canary (and only its canary) in the MOTD
      let work = JSON.parse((await store.get(wkey(b.id))) || "[]"); const raw = b.addrs && typeof b.addrs === "object" ? b.addrs : {}, checks = [], dropped = [];
      const list = work.slice(0, 6), canaries = canariesOf(rec, list), addrs = {};
      for (const w of list) addrs[w.name] = typeof raw[w.name] === "string" ? raw[w.name].toLowerCase().slice(0, 260) : "";
      rec.addrs = addrs;                                         // remembered so the network can make surprise probes between heartbeats
      let credited = 0;
      if (attested) {
        const use = {}; for (const w of list) if (addrs[w.name]) use[addrs[w.name]] = (use[addrs[w.name]] || 0) + 1;
        await Promise.all(list.map(async (w, i) => {
          const dup = addrs[w.name] && use[addrs[w.name]] > 1;   // one address cannot stand in for several customers
          const c = dup ? { name: w.name, ok: false, error: "each server needs its own join address", detail: "shared address", players: 0, latency_ms: null } : await check(rec, w, addrs[w.name], canaries.filter((_, j) => j !== i));
          checks.push(c);
        }));
        // What share of this interval was the server really answering? The heartbeat probes (start and end) are timed by the host, so on their own they
        // only say "it answered when it knew we were coming": both must pass, and then the SURPRISE probes made in between decide the share.
        const sp = spots.get(b.id) || {}, prev = rec.prev || {};
        if (prevAttested) for (const c of checks) { const x = sp[c.name]; if (c.ok && prev[c.name] === true) credited += x && x.total ? x.ok / x.total : 1; }
        rec.prev = {}; for (const c of checks) rec.prev[c.name] = c.ok;
        rec.fails = rec.fails || {}; rec.miss = 0; rec.ok_beats = (rec.ok_beats | 0) + 1;
        for (const c of checks) { rec.fails[c.name] = c.ok ? 0 : (rec.fails[c.name] | 0) + 1; }
        // reputation: every check since the last heartbeat is one audit (failures first, so a flaky host cannot hide them behind its passes)
        const rp = rec.rep = rec.rep || { a: 10, b: 0, since: null }, au = (ok) => { rp.a = LAMBDA * rp.a + (ok ? W : 0); rp.b = LAMBDA * rp.b + (ok ? 0 : W); };
        const sp2 = spots.get(b.id) || {}; let pass = 0, fail = 0; for (const c of checks) c.ok ? pass++ : fail++; for (const k of Object.keys(sp2)) { pass += sp2[k].ok; fail += sp2[k].total - sp2[k].ok; }
        for (let i = 0; i < fail; i++) au(false); for (let i = 0; i < pass; i++) au(true);
        const R = rp.a / (rp.a + rp.b); if (R < SUSPEND && rp.since == null) rp.since = t; else if (R >= RECOVER) rp.since = null;
        if (rp.since != null) { credited = 0; if (t - rp.since > DQ_MS && work.length) { for (const w of work) { dropped.push(w.name); rec.dropped_names = (rec.dropped_names || []).concat(w.name).slice(-50); } work = []; rec.strikes = (rec.strikes | 0) + 1; rp.since = t; } }
        // a machine that keeps failing is not allowed to keep somebody's server
        for (const c of checks) if (rec.fails[c.name] >= FAIL_DROP) { work = work.filter((x) => x.name !== c.name); dropped.push(c.name); delete rec.fails[c.name]; rec.strikes = (rec.strikes | 0) + 1; rec.dropped_names = (rec.dropped_names || []).concat(c.name).slice(-50); }
      } else { rec.prev = {}; rec.miss = (rec.miss | 0) + 1;
        if (work.length && rec.miss >= FAIL_DROP) { dropped.push(...work.map((x) => x.name)); rec.dropped_names = (rec.dropped_names || []).concat(work.map((x) => x.name)).slice(-50); work = []; rec.strikes = (rec.strikes | 0) + 1; rec.miss = 0; } }
      if (dropped.length) await store.put(wkey(b.id), JSON.stringify(work));
      spots.delete(b.id); rec.prev_ok = attested;
      const verified = checks.filter((c) => c.ok).length;
      rec.verif = { t, attested, checks }; await store.put(key(b.id), JSON.stringify(rec));
      const L = await ledger.observe({ id: rec.id, ts: t, active: rec.active, servers: rec.servers, verified: credited, cap: CREDIT_MAX_S, wallet: rec.wallet,
        v: { challenges: asked ? 1 : 0, challenges_ok: attested ? 1 : 0, probes: checks.length, probes_ok: verified } });
      const today = new Date(t).toISOString().slice(0, 10), pend = (L.carry || 0) / 1e6, vd = (L.ver || {})[today] || {};
      return { code: 200, ok: true, challenge: rec.chal.nonce, work: work.map((w) => ({ ...w, canary: V.canary(rec.hash, w.name) })), dropped, earned_usd: (L.paid || 0) / 1e6, pending_usd: pend,
        today_server_hours: +(((L.secs || {})[today] || 0) / 3600).toFixed(3),
        verification: { reputation: rec.rep ? +(rec.rep.a / (rec.rep.a + rec.rep.b)).toFixed(3) : 1, suspended: !!(rec.rep && rec.rep.since != null), attested, asked, verified_servers: verified, checks: checks.map(({ detail, ...c }) => c), verifications_today: (vd.challenges_ok | 0) + (vd.probes_ok | 0), failed_today: ((vd.challenges | 0) - (vd.challenges_ok | 0)) + ((vd.probes | 0) - (vd.probes_ok | 0)) } };
    },
    // Surprise probes. The network calls this at random moments (server.js) so a host cannot keep a server off except right after its heartbeat.
    async spot() {
      for (const f of await store.list("node-")) {
        const rec = JSON.parse(await store.get(f)); if (now() - rec.last > 180000 || !rec.prev_ok || !rec.addrs) continue;
        const work = JSON.parse((await store.get(wkey(rec.id))) || "[]").slice(0, 6); if (!work.length) continue;
        const canaries = canariesOf(rec, work), use = {}; for (const w of work) if (rec.addrs[w.name]) use[rec.addrs[w.name]] = (use[rec.addrs[w.name]] || 0) + 1;
        await Promise.all(work.map(async (w, i) => {
          const a = rec.addrs[w.name]; const c = a && use[a] === 1 ? await check(rec, w, a, canaries.filter((_, j) => j !== i)) : { ok: false };
          const m = spots.get(rec.id) || {}, x = (m[w.name] = m[w.name] || { ok: 0, total: 0 }); x.total++; if (c.ok) x.ok++; spots.set(rec.id, m);
        }));
      }
    },
    async online() { const out = []; for (const f of await store.list("node-")) { const r = JSON.parse(await store.get(f)); if (now() - r.last < 180000) out.push(r); } return out; },
    // give a customer server to the least loaded online node that has room (ram in MB). Returns the node id or null.
    // Only machines that have proven themselves (`ramp` verified heartbeats, fewer than 3 strikes) and never more than 6 servers per machine, whatever the machine claims.
    async place(srv) {
      const c = [];
      for (const r of await this.online()) {
        if ((r.ok_beats | 0) < ramp || (r.strikes | 0) >= 3 || (r.rep && r.rep.since != null) || (r.dropped_names || []).includes(srv.name)) continue;
        const w = JSON.parse((await store.get(wkey(r.id))) || "[]");
        if (w.length < Math.min(r.max_servers, 6) && (r.free_mb || 0) >= srv.mem + 512 && r.ram_share_mb >= srv.mem) c.push({ r, w });
      }
      c.sort((a, z) => a.w.length - z.w.length); const t = c[0]; if (!t) return null;
      if (!t.w.find((x) => x.name === srv.name)) t.w.push({ name: srv.name, owner: srv.owner, flavor: srv.flavor, version: srv.version, mem: srv.mem });
      await store.put(wkey(t.r.id), JSON.stringify(t.w)); return t.r.id;
    },
    async unplace(name) { for (const f of await store.list("work-")) { const w = JSON.parse(await store.get(f)).filter((x) => x.name !== name); await store.put(f, JSON.stringify(w)); } },
    ledger,
  };
};
