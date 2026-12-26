#!/usr/bin/env node
// node settle.js <YYYY-MM-DD> <customer revenue for that day, USD> [--min 1] [--max-rate 0.05] [--fee 5] [--token <USDC contract>] [--force]
//   --fee = the platform's percentage cut of revenue, kept before hosters are paid (default 5; hosters split the other 95%).
//   --max-rate = the most one verified server-hour can be paid (USD, default 0.05). Whatever the pool is bigger than that is simply not paid out.
//   splits the day's pool by VERIFIED server-hours, writes payout-<day>.json to the registry, and (with --token) payout-<day>.csv here
//   in Safe "CSV Airdrop" format. It sends nothing. After you send the batch:  node settle.js --paid <YYYY-MM-DD> <tx hash>
const fs = require("fs"), path = require("path"), f = require("./failover"), ledger = require("./payouts");
const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
// the ledgers live where the API server keeps its machine records: DATA_DIR/nodes (same default as server.js). Run settle on that machine, or point NODES_DIR at a copy.
const e = process.env, store = f._fsStore(e.NODES_DIR || path.join(e.DATA_DIR || path.join(__dirname, "data"), "nodes")), L = ledger(store);
const bad = (m) => { console.error(m); process.exit(1); };
(async () => {
  if (a[0] === "--exit") { const r = await L.exit(a[1], a[2] === "graceful"); return console.log(JSON.stringify(r)); } // node settle.js --exit <machine id> graceful|abrupt
  if (a[0] === "--paid") { const r = await L.markPaid(a[1], a[2]); return console.log("marked paid:", r.day, r.tx); }
  const [d, pool] = a; if (!/^\d{4}-\d\d-\d\d$/.test(d || "") || !(+pool > 0)) bad("usage: node settle.js 2026-11-16 12.50 [--min 1] [--max-rate 0.05] [--fee 5] [--token 0xUSDC] [--force]  |  node settle.js --exit <id> graceful|abrupt  |  node settle.js --paid 2026-11-16 0xTXHASH");
  const tok = opt("--token"); if (tok && !L.WALLET.test(tok)) bad("--token must be the USDC contract address");
  const r = await L.settle(d, +pool, { minUsd: +(opt("--min") || 1), maxRateUsd: +(opt("--max-rate") || 0.05), feePct: +(opt("--fee") || 5), force: a.includes("--force") });
  console.log(JSON.stringify(r, null, 2));
  if (tok && r.payouts.length) { fs.writeFileSync("payout-" + d + ".csv", L.csv(r, tok)); console.log("wrote payout-" + d + ".csv (upload it in the Safe CSV Airdrop app)"); }
})().catch((x) => bad(x.message));
