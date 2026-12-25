"use strict";
/* Proof that a paid host really hosts. A host earns only for time that was VERIFIED, and verification happens constantly:
   1. Challenge: every heartbeat (once a minute) the network sends a fresh random number. The host must answer in its next heartbeat with
      HMAC(sha256(secret), number). A copy-pasted or replayed heartbeat fails, and so does a machine that is not running the agent.
   2. Probe: the network itself connects to the join address of each customer server the host runs (a Minecraft "server list ping") and
      checks that a real Minecraft server answers with this server's secret canary in its MOTD. The host cannot report a server as up
      that the network cannot actually reach.
   Only servers that passed the probe in a heartbeat whose challenge was answered count as hosted time (see payouts.js).
   Probes only go to public addresses (never to private ranges, localhost or well-known ports), so a host cannot aim the network at something else. */
const net = require("net"), dns = require("dns").promises, crypto = require("crypto");
const hmac = (key, msg) => crypto.createHmac("sha256", String(key)).update(String(msg)).digest("hex");
const canary = (hash, name) => "BH-" + hmac(hash, "canary:" + name).slice(0, 10);
const proof = (hash, nonce) => hmac(hash, "challenge:" + nonce);
const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const ADDR = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*|\d{1,3}(\.\d{1,3}){3}):(\d{4,5})$/i;

function parseAddr(s) {
  const m = ADDR.exec(String(s || "")); if (!m || String(s).length > 260) return null;
  const port = parseInt(m[m.length - 1], 10); if (port < 1024 || port > 65535) return null;
  return { host: String(s).slice(0, String(s).lastIndexOf(":")), port };
}
function privateIp(ip) {
  if (net.isIPv4(ip)) { const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)); }
  if (net.isIPv6(ip)) { const x = ip.toLowerCase(); const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x); if (m) return privateIp(m[1]);
    return x === "::" || x === "::1" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb") || x.startsWith("ff"); }
  return true;
}
// resolve to one public IP (and connect to that IP, so the name cannot change between the check and the connection)
async function publicIp(host, allowPrivate) {
  if (net.isIP(host)) return allowPrivate || !privateIp(host) ? host : null;
  let list; try { list = await dns.lookup(host, { all: true }); } catch (e) { return null; }
  if (!list.length) return null;
  if (!allowPrivate && list.some((x) => privateIp(x.address))) return null;
  return list[0].address;
}

const varint = (n) => { const b = []; do { let x = n & 0x7f; n >>>= 7; if (n) x |= 0x80; b.push(x); } while (n); return Buffer.from(b); };
function readVarint(buf, off) { let r = 0, s = 0, i = off; for (;;) { if (i >= buf.length) return null; const b = buf[i++]; r |= (b & 0x7f) << s; if (!(b & 0x80)) return { v: r, n: i - off }; s += 7; if (s > 28) throw new Error("bad varint"); } }
const pack = (b) => Buffer.concat([varint(b.length), b]);
const text = (d) => typeof d === "string" ? d : d && typeof d === "object" ? String(d.text || "") + (Array.isArray(d.extra) ? d.extra.map(text).join("") : "") : "";

// Minecraft Java "server list ping": handshake + status request. Resolves { ok, motd, players, version, latency_ms } or { ok:false, error }.
function javaPing(ip, port, name, ms = 4000) {
  return new Promise((resolve) => {
    const t0 = Date.now(); let buf = Buffer.alloc(0), done = false, s;
    const end = (r) => { if (done) return; done = true; clearTimeout(tm); try { s.destroy(); } catch (e) {} resolve(r); };
    const tm = setTimeout(() => end({ ok: false, error: "timeout" }), ms);
    s = net.connect({ host: ip, port });
    s.on("error", (e) => end({ ok: false, error: e.code || e.message }));
    s.on("connect", () => { const h = Buffer.concat([varint(0), varint(765), pack(Buffer.from(String(name || ip))), Buffer.from([port >> 8, port & 255]), varint(1)]); s.write(Buffer.concat([pack(h), pack(varint(0))])); });
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]); if (buf.length > 2 * 1024 * 1024) return end({ ok: false, error: "reply too big" });
      try {
        const L = readVarint(buf, 0); if (!L || buf.length < L.n + L.v) return;
        let o = L.n; const id = readVarint(buf, o); o += id.n; if (id.v !== 0) return end({ ok: false, error: "not a Minecraft server" });
        const sl = readVarint(buf, o); o += sl.n; const j = JSON.parse(buf.slice(o, o + sl.v).toString("utf8"));
        end({ ok: true, motd: text(j.description), players: (j.players && j.players.online) | 0, version: String((j.version && j.version.name) || ""), latency_ms: Date.now() - t0 });
      } catch (e) { end({ ok: false, error: "not a Minecraft server" }); }
    });
    s.on("close", () => end({ ok: false, error: buf.length ? "not a Minecraft server" : "closed" }));
  });
}

// default probe: address string -> result. Injected in tests.
async function probe(addr, name, opts = {}) {
  const a = parseAddr(addr); if (!a) return { ok: false, error: "bad address" };
  const ip = await publicIp(a.host, opts.allowPrivate); if (!ip) return { ok: false, error: "address is not public" };
  return javaPing(ip, a.port, a.host, opts.timeout || 4000);
}
module.exports = { canary, proof, same, parseAddr, privateIp, javaPing, probe, hmac };
