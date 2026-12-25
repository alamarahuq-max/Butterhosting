const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const f = require("./failover"), V = require("./verify"); let t = Date.UTC(2026, 10, 16, 10, 0, 0);
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nodes-")); let up = {}; // address -> motd the fake network answers with (missing = unreachable)
  const probed = []; const probe = async (addr, name) => { probed.push(addr); return up[addr] !== undefined ? { ok: true, motd: up[addr], players: 2, latency_ms: 40 } : { ok: false, error: "ECONNREFUSED" }; };
  const N = require("./nodes")(f._fsStore(dir), () => t, { probe, ramp: 0 });
  const id = "0123456789abcdef", w = "0x" + "a".repeat(40);
  let r = await N.enroll({ id, ram_share_mb: 4096, max_servers: 3, wallet: w }); assert(r.ok && r.secret);
  assert.equal((await N.enroll({ id })).code, 409);
  assert.equal((await N.heartbeat({ id, secret: "x" })).code, 403);
  const secret = r.secret, hash = sha(secret);
  // the node side of the protocol: answer the last challenge, report join addresses
  let chal = null; const beat = async (o = {}) => { const b = { id, secret, active: true, servers: 0, free_mb: 6000, ...o }; if (chal && !o.noproof) b.proof = o.badproof ? "00" : V.proof(hash, chal); t += 60000; const x = await N.heartbeat(b); if (x.challenge) chal = x.challenge; return x; };
  t -= 60000; r = await beat(); assert(r.ok && r.challenge && !r.verification.asked, "first beat only gets a challenge"); assert.deepEqual(r.work, []);
  const placed = await N.place({ name: "cust-1", owner: "u1", flavor: "paper", version: "LATEST", mem: 1024 }); assert.equal(placed, id);
  r = await beat({ servers: 1 }); assert.equal(r.work.length, 1); assert.equal(r.work[0].name, "cust-1"); const canary = r.work[0].canary; assert.equal(canary, V.canary(hash, "cust-1"));
  assert.equal((await N.heartbeat({ id, secret, active: true })).code, 429);
  // 1. no join address reported -> nothing verified, no hours
  r = await beat({ servers: 1 }); assert(r.verification.attested && r.verification.verified_servers === 0 && r.verification.checks[0].error === "no join address reported"); assert.equal(r.today_server_hours, 0);
  // 2. address reported but nothing answers
  r = await beat({ servers: 1, addrs: { "cust-1": "bore.pub:41000" } }); assert.equal(r.verification.verified_servers, 0); assert(/could not verify/.test(r.verification.checks[0].error)); assert.equal(r.today_server_hours, 0);
  // 3. something answers but it is not our server (wrong canary)
  up["bore.pub:41000"] = "A Minecraft Server"; r = await beat({ servers: 1, addrs: { "cust-1": "bore.pub:41000" } }); assert.equal(r.verification.verified_servers, 0); assert(/could not verify/.test(r.verification.checks[0].error)); assert.equal(r.today_server_hours, 0);
  // 4. the real thing: verified, and hours are credited, one minute per heartbeat
  up["bore.pub:41000"] = "ButterHosting " + canary; const before = probed.length;
  for (let i = 0; i < 5; i++) r = await beat({ servers: 1, addrs: { "cust-1": "bore.pub:41000" } });
  assert.equal(r.verification.verified_servers, 1); assert.equal(r.verification.checks[0].players, 2); assert(Math.abs(r.today_server_hours - 4 / 60) < 0.001, r.today_server_hours);
  assert.equal(probed.length - before, 5); assert(r.verification.verifications_today >= 10, "challenge + probe each minute: " + r.verification.verifications_today);
  // 5. a wrong or missing proof (replayed heartbeat, other machine) means nothing is verified and nothing is probed
  const p0 = probed.length, h0 = r.today_server_hours;
  r = await beat({ servers: 1, addrs: { "cust-1": "bore.pub:41000" }, badproof: true }); assert(!r.verification.attested && r.verification.verified_servers === 0 && probed.length === p0 && r.today_server_hours === h0);
  r = await beat({ servers: 1, addrs: { "cust-1": "bore.pub:41000" }, noproof: true }); assert(!r.verification.attested && r.today_server_hours === h0);
  // a stale challenge (answered after 3 minutes) is not accepted
  const old = chal; t += 200000; r = await N.heartbeat({ id, secret, active: true, servers: 1, proof: V.proof(hash, old), addrs: { "cust-1": "bore.pub:41000" } }); assert(!r.verification.asked && !r.verification.attested); chal = r.challenge;
  // 6. the node cannot get a server probed that it does not host, and standby earns nothing
  r = await beat({ servers: 1, addrs: { "other": "bore.pub:41001", "cust-1": "bore.pub:41000" } }); assert.equal(r.verification.checks.length, 1); const h1 = r.today_server_hours;
  r = await beat({ servers: 1, active: false, addrs: { "cust-1": "bore.pub:41000" } }); assert.equal(r.today_server_hours, h1, "standby machine earns nothing");
  // a silence of hours gives at most 5 minutes
  t += 3 * 3600 * 1000; chal = (await N.heartbeat({ id, secret, active: true, servers: 1 })).challenge; t += 60000; r = await N.heartbeat({ id, secret, active: true, servers: 1, proof: V.proof(hash, chal), addrs: { "cust-1": "bore.pub:41000" } }); assert(r.today_server_hours - h1 < 0.09, r.today_server_hours - h1);
  await N.unplace("cust-1"); r = await beat({ servers: 0 }); assert.equal(r.work.length, 0);
  console.log("nodes ok");
})().catch((e) => { console.error(e); process.exit(1); });
