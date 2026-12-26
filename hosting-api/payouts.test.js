const fs = require("fs"), os = require("os"), path = require("path");
const { _fsStore } = require("./failover"); const ledger = require("./payouts");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pay-")); fs.mkdirSync(path.join(dir, "blobs"));
const store = _fsStore(dir); let T = Date.UTC(2026, 10, 16, 10, 0, 0); const L = ledger(store, () => T);
let ok = 0, bad = 0; const t = (n, c, d) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " " + JSON.stringify(d))); };
const W1 = "0x" + "a".repeat(40), W2 = "0x" + "b".repeat(40), day = "2026-11-16";
(async () => {
  const beat = async (id, o) => { await L.observe({ id, wallet: o.w, active: o.active, servers: o.servers, verified: o.servers }); };
  // machine A hosts 2 servers for one hour (heartbeats every 60 s); B hosts 1 server for one hour; C is on standby; D has no wallet
  for (let i = 0; i <= 60; i++) { await beat("A", { w: W1, active: true, servers: 2 }); await beat("B", { w: W2, active: true, servers: 1 }); await beat("C", { w: W2, active: false, servers: 3 }); await beat("D", { active: true, servers: 1 }); T += 60000; }
  let r = await L.settle(day, 30, { minUsd: 1, feePct: 0 }); const g = (id) => r.payouts.find((p) => p.id === id);
  t("A (2 servers x 1 h) has 2 server-hours", Math.abs(g("A").server_hours - 2) < 0.02, g("A"));
  t("B (1 server x 1 h) has 1 server-hour", Math.abs(g("B").server_hours - 1) < 0.02, g("B"));
  t("standby machine earns nothing", g("C").server_hours === 0 && g("C").pay_usd === 0);
  t("pool is split by server-hours (A about 2x B)", g("A").pay_usd > 1.9 * g("B").pay_usd && g("A").pay_usd < 2.1 * g("B").pay_usd, [g("A").pay_usd, g("B").pay_usd]);
  t("machine with no wallet is held, not paid", g("D").pay_usd === 0 && g("D").held_reason === "no wallet set", g("D"));
  const paid = r.payouts.reduce((a, p) => a + p.pay_usd + p.held_usd + p.held_back_usd, 0);
  t("payouts + held + dust equal the pool exactly", Math.abs(paid + r.unassigned_dust_usd - 30) < 1e-9, [paid, r.unassigned_dust_usd]);
  // offline gap: machine A goes silent for 3 hours then beats once -> only MAXGAP seconds credited
  const before = JSON.parse(await store.get("ledger-A.json")).secs[day]; T += 3 * 3600 * 1000; await beat("A", { w: W1, active: true, servers: 2 });
  const after = JSON.parse(await store.get("ledger-A.json")).secs[day]; t("a 3-hour silence earns at most 5 minutes", after - before <= 300 * 2 + 1e-6, after - before);
  // minimum payout carries over
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "pay-")); fs.mkdirSync(path.join(dir2, "blobs")); const s2 = _fsStore(dir2); let T2 = Date.UTC(2026, 10, 17, 0, 0, 0); const L2 = ledger(s2, () => T2);
  for (let i = 0; i <= 10; i++) { await L2.observe({ id: "Z", wallet: W1, active: true, servers: 1, verified: 1 }); T2 += 60000; }
  { const j = JSON.parse(await s2.get("ledger-Z.json")); j.first = Date.UTC(2024, 0, 1); await s2.put("ledger-Z.json", JSON.stringify(j)); } // a machine that has been around for years: nothing held back
  let r2 = await L2.settle("2026-11-17", 0.5, { minUsd: 1, feePct: 0 }); t("small balance is held below the minimum", r2.payouts[0].pay_usd === 0 && r2.payouts[0].held_reason === "below minimum", r2.payouts[0]);
  T2 = Date.UTC(2026, 10, 18, 0, 0, 0); for (let i = 0; i <= 10; i++) { await L2.observe({ id: "Z", wallet: W1, active: true, servers: 1, verified: 1 }); T2 += 60000; }
  r2 = await L2.settle("2026-11-18", 0.6, { minUsd: 1, feePct: 0 }); t("held balance is paid once it reaches the minimum", r2.payouts[0].pay_usd > 1 && r2.payouts[0].held_usd === 0, r2.payouts[0]); const r18 = r2;
  t("rejects a malformed wallet", !L.WALLET.test("0x123") && L.WALLET.test(W1));
  r2 = await L2.settle("2030-01-01", 10); t("nobody hosted, nothing paid", r2.payouts.length === 0);
  // safety: a day cannot be settled twice, the CSV only lists payable rows, and marking paid works once
  let dup = ""; try { await L2.settle("2026-11-18", 0.6, { feePct: 0 }); } catch (e) { dup = e.message; } t("settling the same day twice is refused", /already settled/.test(dup), dup);
  const TOK = "0x" + "c".repeat(40), csv = L2.csv(r18, TOK).trim().split("\n"); t("CSV has a header and one row per payable wallet", csv.length === 2 && csv[0] === "token_type,token_address,receiver,amount,id" && csv[1].startsWith("erc20," + TOK + "," + W1 + ","), csv);
  t("CSV amount equals the payout", Math.abs(+csv[1].split(",")[3] - r18.payouts[0].pay_usd) < 1e-9, csv[1]);
  let e1 = ""; try { L2.csv(r18, "nope"); } catch (e) { e1 = e.message; } t("CSV needs a real token address", /USDC/.test(e1));
  const hash = "0x" + "d".repeat(64), pd = await L2.markPaid("2026-11-18", hash); t("marking paid records the transaction", pd.status === "paid" && pd.tx === hash);
  let e2 = ""; try { await L2.markPaid("2026-11-18", hash); } catch (e) { e2 = e.message; } t("a day cannot be marked paid twice", /already marked paid/.test(e2), e2);
  let e3 = ""; try { await L2.markPaid("2026-11-18", "0x12"); } catch (e) { e3 = e.message; } t("a bad transaction hash is refused", /transaction hash/.test(e3), e3);
    // held-back amount (Storj schedule): 75% months 1-3, 50% 4-6, 25% 7-9, 0 after; half back at month 16; graceful exit pays the rest, abrupt exit forfeits it
  { const d3 = fs.mkdtempSync(path.join(os.tmpdir(), "pay-")); fs.mkdirSync(path.join(d3, "blobs")); const s3 = _fsStore(d3); let T3 = Date.UTC(2026, 0, 1, 0, 0, 0); const L3 = ledger(s3, () => T3);
    const run = async (id) => { for (let i = 0; i < 3; i++) { await L3.observe({ id, wallet: W1, active: true, verified: 1 }); T3 += 60000; } };
    await run("N"); const day0 = new Date(T3 - 60000).toISOString().slice(0, 10);
    let q = await L3.settle(day0, 8, { minUsd: 0.01, feePct: 0 }); t("month 1: 75% of earnings are held back", q.payouts[0].hold_pct === 75 && Math.abs(q.payouts[0].held_back_usd - 6) < 1e-9 && Math.abs(q.payouts[0].pay_usd - 2) < 1e-9, q.payouts[0]);
    const at = async (months) => { T3 = Date.UTC(2026, 0, 1) + months * 30 * 86400000 + 3600000; await run("N"); const dd = new Date(T3 - 60000).toISOString().slice(0, 10); return (await L3.settle(dd, 8, { minUsd: 0.01, feePct: 0 })).payouts[0]; };
    let x = await at(4); t("month 5: 50% held", x.hold_pct === 50, x); x = await at(7.5); t("month 8: 25% held", x.hold_pct === 25, x); x = await at(10); t("month 11: nothing held", x.hold_pct === 0 && x.held_back_usd === 0, x);
    const heldBefore = JSON.parse(await s3.get("bal-N.json")).held; x = await at(15.5); const bal = JSON.parse(await s3.get("bal-N.json"));
    t("month 16: half of what was held comes back (once)", bal.rel === true && Math.abs(bal.held - Math.floor(heldBefore / 2)) <= 1 && x.pay_usd > 0, [heldBefore, bal.held]);
    const gone = await L3.exit("N", false); t("abrupt exit forfeits what is still held", gone.forfeited_usd > 0 && JSON.parse(await s3.get("bal-N.json")).held === 0, gone);
    T3 += 86400000; await run("M"); await L3.settle(new Date(T3 - 60000).toISOString().slice(0, 10), 8, { minUsd: 0.01, feePct: 0 }); const mh = JSON.parse(await s3.get("bal-M.json")).held; const ok2 = await L3.exit("M", true); t("graceful exit pays out what was held", mh > 0 && ok2.carry_usd * 1e6 >= mh, ok2); }
  // platform fee: 5% of revenue is kept before hosters are paid, by default
  { const d4 = fs.mkdtempSync(path.join(os.tmpdir(), "pay-")); fs.mkdirSync(path.join(d4, "blobs")); const s4 = _fsStore(d4); let T4 = Date.UTC(2026, 10, 16, 10, 0, 0); const L4 = ledger(s4, () => T4);
    await L4.observe({ id: "F", wallet: W1, active: true, verified: 1 }); T4 += 3600000; await L4.observe({ id: "F", wallet: W1, active: true, verified: 1 });
    const rf = await L4.settle("2026-11-16", 100, { minUsd: 0.01 });
    t("default fee is 5% of revenue", rf.fee_pct === 5 && Math.abs(rf.platform_fee_usd - 5) < 1e-9 && Math.abs(rf.pool_usd - 95) < 1e-9, rf);
    t("hoster is paid out of the 95% pool, not the full revenue", Math.abs(rf.payouts[0].earned_usd - 95) < 1e-6, rf.payouts[0]); }
console.log(ok + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0);
})();
