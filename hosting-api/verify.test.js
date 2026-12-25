const assert = require("assert"), net = require("net"), V = require("./verify");
let ok = 0; const t = (n, c, d) => { if (!c) { console.log("FAIL " + n + " " + JSON.stringify(d)); process.exit(1); } ok++; console.log("PASS " + n); };
const varint = (n) => { const b = []; do { let x = n & 0x7f; n >>>= 7; if (n) x |= 0x80; b.push(x); } while (n); return Buffer.from(b); };
// a tiny fake Minecraft server: answers the handshake + status request like the real one
function fake(motd, opts = {}) {
  return new Promise((res) => { const s = net.createServer((c) => {
    if (opts.silent) return; if (opts.garbage) { c.end("hello, I am a web server\r\n"); return; }
    let buf = Buffer.alloc(0); c.on("data", (d) => { buf = Buffer.concat([buf, d]); if (buf.length < 12) return;
      const j = Buffer.from(JSON.stringify({ version: { name: "Paper 1.21", protocol: 765 }, players: { online: 3, max: 20 }, description: opts.component ? { text: "", extra: [{ text: motd }] } : motd, favicon: "data:image/png;base64," + "A".repeat(opts.big || 10) }));
      const body = Buffer.concat([varint(0), varint(j.length), j]); c.write(Buffer.concat([varint(body.length), body])); }); c.on("error", () => {}); });
    s.listen(0, "127.0.0.1", () => res({ s, port: s.address().port })); });
}
(async () => {
  const h = "a".repeat(64), c1 = V.canary(h, "cust-1");
  t("canary is stable, per server and per node", c1 === V.canary(h, "cust-1") && c1 !== V.canary(h, "cust-2") && c1 !== V.canary("b".repeat(64), "cust-1") && /^BH-[0-9a-f]{10}$/.test(c1), c1);
  t("proof depends on the number", V.proof(h, "x") !== V.proof(h, "y") && V.same(V.proof(h, "x"), V.proof(h, "x")) && !V.same("a", "ab"));
  t("addresses: good ones parse", JSON.stringify(V.parseAddr("bore.pub:12345")) === '{"host":"bore.pub","port":12345}' && V.parseAddr("1.2.3.4:25565").port === 25565);
  t("addresses: junk, low ports and odd characters are refused", ["", "bore.pub", "bore.pub:22", "bore.pub:80", "bore.pub:70000", "a b:25565", "x/..:25565", "bore.pub:25565/x", "[::1]:25565"].every((x) => !V.parseAddr(x)));
  t("private and local ranges are recognised", ["127.0.0.1", "10.1.2.3", "192.168.0.9", "172.16.5.5", "172.31.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "224.0.0.1"].every(V.privateIp) && ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700::1111"].every((x) => !V.privateIp(x)));
  t("probe will not touch localhost or private addresses", (await V.probe("127.0.0.1:25565", "x")).error === "address is not public" && (await V.probe("169.254.169.254:8080", "x")).error === "address is not public" && (await V.probe("localhost:25565", "x")).ok === false);
  let a = await fake("hello " + c1 + " world"), r = await V.probe("127.0.0.1:" + a.port, "cust-1", { allowPrivate: true });
  t("a real Minecraft status reply is read", r.ok && r.motd.includes(c1) && r.players === 3 && r.version === "Paper 1.21" && r.latency_ms >= 0, r); a.s.close();
  a = await fake(c1, { component: true }); r = await V.probe("127.0.0.1:" + a.port, "cust-1", { allowPrivate: true }); t("MOTD in the chat-component form is read", r.ok && r.motd === c1, r); a.s.close();
  a = await fake(c1, { big: 300000 }); r = await V.probe("127.0.0.1:" + a.port, "cust-1", { allowPrivate: true }); t("a reply that arrives in many pieces (big icon) is read", r.ok && r.motd === c1, r.error); a.s.close();
  a = await fake("x", { garbage: true }); r = await V.probe("127.0.0.1:" + a.port, "x", { allowPrivate: true }); t("a web server is not a Minecraft server", !r.ok && r.error === "not a Minecraft server", r); a.s.close();
  a = await fake("x", { silent: true }); r = await V.probe("127.0.0.1:" + a.port, "x", { allowPrivate: true, timeout: 400 }); t("a server that never answers times out", !r.ok && r.error === "timeout", r); a.s.close();
  const dead = net.createServer().listen(0, "127.0.0.1"); await new Promise((x) => dead.on("listening", x)); const dp = dead.address().port; dead.close(); await new Promise((x) => setTimeout(x, 50));
  r = await V.probe("127.0.0.1:" + dp, "x", { allowPrivate: true }); t("a closed port fails fast", !r.ok && /ECONNREFUSED/.test(r.error), r);
  console.log(ok + " passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
