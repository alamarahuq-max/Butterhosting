// PROOF OF CONCEPT: pay machine owners (hosters) for the hours they hosted. No money moves here.
// 1. The main server watches each backup machine's heartbeat and adds "server-seconds" to that machine's ledger,
//    but only for time the network VERIFIED (see verify.js / nodes.js), and never more than MAXGAP seconds per heartbeat
//    (so a machine that goes offline earns nothing for the gap).
// 2. Once a day, settle() takes the day's REVENUE from customers (USD) and keeps a platform fee off the top (feePct, default 5% - hosters keep the
//    other 95%). What is left (the "pool") is split between machines by verified server-seconds. Amounts are whole micro-dollars (USDC has 6
//    decimals), so the payouts add up to exactly what was paid out; dust and anything under the minimum is carried to the next day.
// 3. settle() writes payout-<day>.json with status "pending". Sending the crypto is a separate step (see send()), which is NOT implemented:
//    it needs a treasury wallet key, and that must not live in this repo.
const WALLET = /^0x[0-9a-fA-F]{40}$/;           // EVM address (USDC on Base/Polygon etc.)
const MAXGAP = 300, MAX_SERVERS = 6;            // seconds credited per heartbeat at most; servers counted per machine at most
const FEE_PCT = 5;                              // the platform's cut of customer revenue; hosters split the other 95%
const day = (t) => new Date(t).toISOString().slice(0, 10);
// Held-back amount, copied from Storj's storage-node payouts (storj.dev/node/faq/held-back-amount): a new machine is paid only part of what it earns,
// the rest is held. 75% held in months 1-3, 50% in 4-6, 25% in 7-9, nothing after. At month 16 half of what was held is returned, the other half is
// returned when the machine leaves properly (graceful exit) and lost if it just disappears (abrupt exit). It makes a fake machine pay for its own cheating.
const MONTH = 30 * 86400000;
const holdPct = (age) => age < 3 ? 75 : age < 6 ? 50 : age < 9 ? 25 : 0;
const num = (v) => (typeof v === "number" && isFinite(v) && v > 0 ? v : 0);

module.exports = function ledger(store, now = () => Date.now()) {
  const clean = (id) => String(id).replace(/[^A-Za-z0-9-]/g, "");
  const key = (id) => "ledger-" + clean(id) + ".json", bkey = (id) => "bal-" + clean(id) + ".json";
  // Two files per machine, written by two different programs: ledger-<id> (hours; only the running server writes it) and bal-<id>
  // (carry / paid; only settle writes it). A heartbeat that was in flight while settle ran can therefore never undo a payment.
  async function load(id) { const s = await store.get(key(id)); return s ? JSON.parse(s) : { id, wallet: null, last: null, secs: {} }; }
  async function balance(L) { const s = await store.get(bkey(L.id)); if (s) { const b = JSON.parse(s); return { carry: b.carry || 0, paid: b.paid || 0, held: b.held || 0, forfeited: b.forfeited || 0, rel: !!b.rel, exited: b.exited || null }; } return { carry: L.carry || 0, paid: L.paid || 0, held: 0, forfeited: 0, rel: false, exited: null }; } // old single-file ledgers: start from what they held
  return {
    // heartbeat = the machine's device-<id>.json: { id, ts, active, servers, wallet }
    async observe(hb) {
      const L = await load(hb.id), t = now();
      if (hb.wallet && WALLET.test(hb.wallet)) L.wallet = hb.wallet;
      if (L.first == null) L.first = t;
      // hb.verified (a number of servers, may be a fraction; set by nodes.js from the challenge and the probes) is the only thing that counts.
      // What a machine says about itself earns nothing. hb.cap = most seconds this heartbeat may credit.
      const n = num(hb.verified), cap = Math.min(num(hb.cap) || MAXGAP, MAXGAP);
      if (L.last != null && hb.active && n > 0) {
        const dt = Math.max(0, Math.min((t - L.last) / 1000, cap)), d = day(t);
        L.secs[d] = (L.secs[d] || 0) + dt * Math.min(n, MAX_SERVERS);
      }
      if (hb.v) { // verification counters per day: how many checks were made and how many passed
        const d = day(t), v = (L.ver = L.ver || {}), x = (v[d] = v[d] || { challenges: 0, challenges_ok: 0, probes: 0, probes_ok: 0 });
        x.challenges += hb.v.challenges | 0; x.challenges_ok += hb.v.challenges_ok | 0; x.probes += hb.v.probes | 0; x.probes_ok += hb.v.probes_ok | 0;
        const keep = Object.keys(v).sort().slice(-60); for (const k of Object.keys(v)) if (!keep.includes(k)) delete v[k];
      }
      delete L.carry; delete L.paid; L.last = t; await store.put(key(hb.id), JSON.stringify(L));
      return { ...L, ...(await balance(L)) };
    },
    // split revenueUsd (what customers paid that day) between machines, after the platform's feePct is kept off the top.
    // minUsd: smaller balances wait (carry) until they reach it.
    // maxRateUsd: the most one verified server-hour can ever be paid. The rest of the pool is NOT paid out (unspent_usd), so a flood of fake
    // machines cannot drain the whole pool, however little real hosting there is.
    async settle(d, revenueUsd, { minUsd = 1, force = false, maxRateUsd = Infinity, feePct = FEE_PCT } = {}) {
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || !(revenueUsd > 0) || !isFinite(revenueUsd)) throw new Error("need a day (YYYY-MM-DD) and revenue above zero");
      if (!(feePct >= 0) || feePct > 100 || !isFinite(feePct)) throw new Error("feePct must be between 0 and 100");
      if (!force && await store.get("payout-" + d + ".json")) throw new Error("day " + d + " was already settled; running it again would pay twice");
      const revMicro = Math.floor(revenueUsd * 1e6), feeMicro = Math.floor(revMicro * feePct / 100), micro = revMicro - feeMicro, files = (await store.list("ledger-")), L = [];
      for (const f of files) { const x = JSON.parse(await store.get(f)); Object.assign(x, await balance(x)); L.push(x); }
      const total = L.reduce((a, x) => a + (x.secs[d] || 0), 0), out = [];
      if (total <= 0) return { day: d, revenue_usd: revMicro / 1e6, platform_fee_usd: feeMicro / 1e6, fee_pct: feePct, pool_usd: micro / 1e6, total_server_hours: 0, payouts: [], note: "nobody hosted, nothing paid" };
      let given = 0;
      const maxMicro = (secs) => maxRateUsd === Infinity ? Infinity : Math.floor(maxRateUsd * 1e6 * secs / 3600);
      for (const x of L) {
        const share = Math.min(Math.floor(micro * (x.secs[d] || 0) / total), maxMicro(x.secs[d] || 0)); given += share;
        const first = x.first != null ? x.first : (Object.keys(x.secs).sort()[0] ? Date.parse(Object.keys(x.secs).sort()[0]) : Date.parse(d)), age = Math.max(0, (Date.parse(d) - first) / MONTH), pct = holdPct(age);
        const held = Math.floor(share * pct / 100); x.held = (x.held || 0) + held; x.carry = (x.carry || 0) + share - held;
        if (age >= 15 && !x.rel && x.held > 0) { const r = Math.floor(x.held / 2); x.held -= r; x.carry += r; x.rel = true; } // month 16: half of what was held comes back
        const ok = x.wallet && x.carry >= Math.round(minUsd * 1e6);
        out.push({ id: x.id, wallet: x.wallet, server_hours: +((x.secs[d] || 0) / 3600).toFixed(3), earned_usd: share / 1e6, held_back_usd: held / 1e6, hold_pct: pct, pay_usd: ok ? x.carry / 1e6 : 0, held_usd: ok ? 0 : x.carry / 1e6, held_reason: ok ? null : (x.wallet ? "below minimum" : "no wallet set") });
        if (ok) { x.paid += x.carry; x.carry = 0; }
      }
      for (const x of L) await store.put(bkey(x.id), JSON.stringify({ id: x.id, carry: x.carry, paid: x.paid, held: x.held || 0, forfeited: x.forfeited || 0, rel: !!x.rel, exited: x.exited || null }));
      const res = { day: d, revenue_usd: revMicro / 1e6, platform_fee_usd: feeMicro / 1e6, fee_pct: feePct, pool_usd: micro / 1e6, unassigned_dust_usd: (micro - given) / 1e6, max_rate_usd_per_hour: maxRateUsd === Infinity ? null : maxRateUsd, total_server_hours: +(total / 3600).toFixed(3), payouts: out, status: "pending" };
      await store.put("payout-" + d + ".json", JSON.stringify(res)); return res;
    },
    // Safe "CSV Airdrop" format (app.safe.global): one USDC transfer per row, so the whole day is sent from a multisig in one transaction. No key lives in this repo.
    csv(res, tokenAddress) {
      if (!WALLET.test(tokenAddress || "")) throw new Error("token must be the USDC contract address (0x + 40 hex)");
      const rows = res.payouts.filter((x) => x.pay_usd > 0 && WALLET.test(x.wallet || ""));
      return ["token_type,token_address,receiver,amount,id"].concat(rows.map((x) => ["erc20", tokenAddress, x.wallet, x.pay_usd.toFixed(6), ""].join(","))).join("\n") + "\n";
    },
    // A machine leaves the network. graceful: everything held is paid out with its next payout. abrupt (it just vanished): what was held is forfeited.
    async exit(id, graceful) {
      const s = await store.get(key(id)); if (!s) throw new Error("unknown machine " + id);
      const L = JSON.parse(s), b = await balance(L); if (b.exited) throw new Error(id + " already exited (" + b.exited + ")");
      if (graceful) { b.carry += b.held; b.held = 0; } else { b.forfeited += b.held; b.held = 0; }
      b.exited = graceful ? "graceful" : "abrupt"; await store.put(bkey(id), JSON.stringify({ id, ...b })); return { id, mode: b.exited, carry_usd: b.carry / 1e6, forfeited_usd: b.forfeited / 1e6 };
    },
    // after the batch was sent: remember the transaction so the same day is never sent twice
    async markPaid(d, tx) {
      if (!/^0x[0-9a-fA-F]{64}$/.test(tx || "")) throw new Error("tx must be a transaction hash (0x + 64 hex)");
      const s = await store.get("payout-" + d + ".json"); if (!s) throw new Error("no payout for " + d);
      const res = JSON.parse(s); if (res.status === "paid") throw new Error(d + " is already marked paid (" + res.tx + ")");
      res.status = "paid"; res.tx = tx; res.paid_at = now(); await store.put("payout-" + d + ".json", JSON.stringify(res)); return res;
    },
    WALLET,
  };
};
