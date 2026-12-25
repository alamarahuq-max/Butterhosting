// End to end: the real agent code (app/lib/commercial.js) talks over HTTP to the real network code (nodes.js + verify.js).
// Docker and the Minecraft server are stood in for by small fakes, so this runs anywhere.
const assert = require("assert"), http = require("http"), net = require("net"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
process.env.BUTTER_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "bh-"));
const f = require("./failover"), V = require("./verify");
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const varint = (n) => { const b = []; do { let x = n & 0x7f; n >>>= 7; if (n) x |= 0x80; b.push(x); } while (n); return Buffer.from(b); };
let motd = "nothing yet", mcUp = true;
const mc = net.createServer((c) => { if (!mcUp) return c.destroy(); c.on("error", () => {}); c.on("data", () => { const j = Buffer.from(JSON.stringify({ version: { name: "Paper" }, players: { online: 1, max: 20 }, description: motd })); const body = Buffer.concat([varint(0), varint(j.length), j]); c.write(Buffer.concat([varint(body.length), body])); }); });
let t = Date.UTC(2026, 11, 1, 10, 0, 0);
(async () => {
  await new Promise((r) => mc.listen(0, "127.0.0.1", r)); const mcPort = mc.address().port;
  const N = require("./nodes")(f._fsStore(fs.mkdtempSync(path.join(os.tmpdir(), "net-"))), () => t, { allowPrivate: true, ramp: 0 });
  const api = http.createServer(async (req, res) => { let b = ""; for await (const d of req) b += d; const r = await N[req.url.split("/")[2]](JSON.parse(b)); const { code, ...rest } = r; res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(rest)); });
  await new Promise((r) => api.listen(0, "127.0.0.1", r)); process.env.BUTTER_NETWORK_API = "http://127.0.0.1:" + api.address().port;
  // stand-ins for Docker and the server manager (what the agent would see on a real machine)
  const dk = require("../app/lib/docker"); dk.ps = async () => [{ Names: "bw-cust-1", State: "running", Labels: "buttercommercial=1,butterowner=u1" }]; dk.engine = async () => true; dk.exists = async () => true;
  const sys = require("../app/lib/sys"); sys.mem = () => ({ total: 8000, avail: 6000 });
  const srvm = require("../app/lib/servers"); srvm.joinOf = (n) => (n === "cust-1" ? "127.0.0.1:" + mcPort : null); srvm.share = async () => { throw new Error("no link"); };
  const C = require("../app/lib/commercial"), core = require("../app/lib/core"), c = core.loadCfg().commercial;
  c.enabled = true; c.wallet = "0x" + "a".repeat(40);
  const beat = async () => { t += 60000; await C.beat(); return C.summary(); };
  t -= 60000; let s = await beat(); assert.equal(s.state, "online", s.error); assert(c.secret, "enrolled");
  await N.place({ name: "cust-1", owner: "u1", flavor: "paper", version: "LATEST", mem: 1024 });
  s = await beat(); // work arrives, canary learned
  const canary = V.canary(sha(c.secret), "cust-1"); assert(/^BH-/.test(canary));
  // the server answers with the wrong MOTD: attested, but not verified, nothing earned
  s = await beat(); assert(s.verification.attested, "agent answered the challenge"); assert.equal(s.verification.verified_servers, 0); assert(/could not verify/.test(s.verification.checks[0].error));
  // reconcile would normally set the MOTD; the fake server now shows it
  motd = "ButterHosting " + canary;
  for (let i = 0; i < 4; i++) s = await beat();
  assert.equal(s.verification.verified_servers, 1, JSON.stringify(s.verification)); assert(s.verification.verifications_today >= 8, "verifications: " + s.verification.verifications_today);
  // the machine's server goes down: the next minute earns nothing
  mcUp = false; const before = (await (async () => { const L = await N.ledger.observe({ id: c.node_id, ts: t, active: false, servers: 0, verified: 0 }); return Object.values(L.secs).reduce((a, x) => a + x, 0); })());
  s = await beat(); assert.equal(s.verification.verified_servers, 0); assert(!s.verification.checks[0].ok);
  const after = Object.values((await N.ledger.observe({ id: c.node_id, ts: t, active: false, servers: 0, verified: 0 })).secs).reduce((a, x) => a + x, 0); assert.equal(after, before, "a down server must earn nothing");
  console.log("agent <-> network verification ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
