"use strict";
/* Paid-host network. Anyone can turn on "Host commercially" in ButterOS or the Butter app. The machine enrolls here, sends a heartbeat every minute,
   and is credited server-seconds in the payouts ledger (see payouts.js; no money moves in this proof of concept).
   Work: the site (or an admin) assigns customer servers to a node with assign(); the node fetches them in its heartbeat reply and runs them.
   A node's secret is shown to it once and only a hash is stored. */
const crypto = require("crypto");
const ledgerOf = require("./payouts"), V = require("./verify");
const ID = /^[a-f0-9]{16}$/, WALLET = /^0x[0-9a-fA-F]{40}$/;
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

module.exports = function nodes(store, now = () => Date.now(), opts = {}) {
  const probe = opts.probe || ((addr, name) => V.probe(addr, name, opts));
  const ledger = ledgerOf(store, now), key = (id) => "node-" + id + ".json", wkey = (id) => "work-" + id + ".json";
  const rl = new Map(); // tiny per-id rate limit: at most one heartbeat per 10 s
  async function load(id) { const s = await store.get(key(id)); return s ? JSON.parse(s) : null; }
  const n = (v, lo, hi, d) => { const x = parseInt(v, 10); return isNaN(x) ? d : Math.max(lo, Math.min(hi, x)); };
  return {
    async enroll(b) {
      if (!ID.test(b.id || "")) return { code: 400, error: "bad id" };
      if (await load(b.id)) return { code: 409, error: "already enrolled (use your saved secret)" };
      const secret = crypto.randomBytes(24).toString("hex");
      const rec = { id: b.id, hash: sha(secret), created: now(), platform: String(b.platform || "").slice(0, 20), version: String(b.version || "").slice(0, 20), ram_share_mb: n(b.ram_share_mb, 512, 262144, 2048), max_servers: n(b.max_servers, 1, 50, 2), wallet: WALLET.test(b.wallet || "") ? b.wallet : null, last: 0, active: false, servers: 0 };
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
      rec.chal = { nonce: crypto.randomBytes(16).toString("hex"), t };
      // 2. probes: connect to every customer server this node runs and look for its canary in the MOTD
      const work = JSON.parse((await store.get(wkey(b.id))) || "[]"), addrs = b.addrs && typeof b.addrs === "object" ? b.addrs : {}, checks = [];
      if (attested) {
        const list = work.slice(0, 6);
        await Promise.all(list.map(async (w) => {
          const addr = typeof addrs[w.name] === "string" ? addrs[w.name] : "";
          let r; try { r = addr ? await probe(addr, w.name) : { ok: false, error: "no join address reported" }; } catch (e) { r = { ok: false, error: "probe failed" }; }
          const pass = !!(r && r.ok && String(r.motd || "").includes(V.canary(rec.hash, w.name)));
          checks.push({ name: w.name, ok: pass, error: pass ? null : (r && r.ok ? "wrong server answered (canary missing)" : (r && r.error) || "no answer"), players: pass ? r.players | 0 : 0, latency_ms: pass ? r.latency_ms | 0 : null });
        }));
      }
      const verified = checks.filter((c) => c.ok).length;
      rec.verif = { t, attested, checks }; await store.put(key(b.id), JSON.stringify(rec));
      const L = await ledger.observe({ id: rec.id, ts: t, active: rec.active, servers: rec.servers, verified, wallet: rec.wallet,
        v: { challenges: asked ? 1 : 0, challenges_ok: attested ? 1 : 0, probes: checks.length, probes_ok: verified } });
      const today = new Date(t).toISOString().slice(0, 10), pend = (L.carry || 0) / 1e6, vd = (L.ver || {})[today] || {};
      return { code: 200, ok: true, challenge: rec.chal.nonce, work: work.map((w) => ({ ...w, canary: V.canary(rec.hash, w.name) })), earned_usd: (L.paid || 0) / 1e6, pending_usd: pend,
        today_server_hours: +(((L.secs || {})[today] || 0) / 3600).toFixed(3),
        verification: { attested, asked, verified_servers: verified, checks, verifications_today: (vd.challenges_ok | 0) + (vd.probes_ok | 0), failed_today: ((vd.challenges | 0) - (vd.challenges_ok | 0)) + ((vd.probes | 0) - (vd.probes_ok | 0)) } };
    },
    async online() { const out = []; for (const f of await store.list("node-")) { const r = JSON.parse(await store.get(f)); if (now() - r.last < 180000) out.push(r); } return out; },
    // give a customer server to the least loaded online node that has room (ram in MB). Returns the node id or null.
    async place(srv) {
      const c = (await this.online()).filter((r) => r.active !== undefined && r.servers < r.max_servers && (r.free_mb || 0) >= srv.mem + 512 && r.ram_share_mb >= srv.mem);
      c.sort((a, z) => a.servers - z.servers); const t = c[0]; if (!t) return null;
      const w = JSON.parse((await store.get(wkey(t.id))) || "[]"); if (!w.find((x) => x.name === srv.name)) w.push({ name: srv.name, owner: srv.owner, flavor: srv.flavor, version: srv.version, mem: srv.mem });
      await store.put(wkey(t.id), JSON.stringify(w)); return t.id;
    },
    async unplace(name) { for (const f of await store.list("work-")) { const w = JSON.parse(await store.get(f)).filter((x) => x.name !== name); await store.put(f, JSON.stringify(w)); } },
    ledger,
  };
};
