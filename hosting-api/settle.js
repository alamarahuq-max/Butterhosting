#!/usr/bin/env node
// node settle.js <YYYY-MM-DD> <pool in USD> [--min 1] [--token <USDC contract>] [--force]
//   splits the day's pool by VERIFIED server-hours, writes payout-<day>.json to the registry, and (with --token) payout-<day>.csv here
//   in Safe "CSV Airdrop" format. It sends nothing. After you send the batch:  node settle.js --paid <YYYY-MM-DD> <tx hash>
const fs = require("fs"), f = require("./failover"), ledger = require("./payouts");
const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const e = process.env, store = e.REGISTRY_DIR ? f._fsStore(e.REGISTRY_DIR) : f._githubStore(e.REGISTRY_REPO, e.REGISTRY_TOKEN), L = ledger(store);
const bad = (m) => { console.error(m); process.exit(1); };
(async () => {
  if (a[0] === "--paid") { const r = await L.markPaid(a[1], a[2]); return console.log("marked paid:", r.day, r.tx); }
  const [d, pool] = a; if (!/^\d{4}-\d\d-\d\d$/.test(d || "") || !(+pool > 0)) bad("usage: node settle.js 2026-11-16 12.50 [--min 1] [--token 0xUSDC] [--force]  |  node settle.js --paid 2026-11-16 0xTXHASH");
  const tok = opt("--token"); if (tok && !L.WALLET.test(tok)) bad("--token must be the USDC contract address");
  const r = await L.settle(d, +pool, { minUsd: +(opt("--min") || 1), force: a.includes("--force") });
  console.log(JSON.stringify(r, null, 2));
  if (tok && r.payouts.length) { fs.writeFileSync("payout-" + d + ".csv", L.csv(r, tok)); console.log("wrote payout-" + d + ".csv (upload it in the Safe CSV Airdrop app)"); }
})().catch((x) => bad(x.message));
