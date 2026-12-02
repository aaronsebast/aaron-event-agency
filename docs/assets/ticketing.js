/* AARON · tickets: unguessable codes, one QR code per ticket, and the verify link it opens.
   Works in the browser (window.TICKETS) and in Node for tests (module.exports).

   Each ticket's QR code is a normal https link to verify.html, so any phone camera or
   Google Lens opens it. The ticket details travel in the link's #fragment (never sent to a
   server) with an HMAC signature, so a typo'd or edited link shows as "not valid".

   Honest limit: without a server the signing key has to ship with the website, so a
   determined person could forge a signature. A real launch signs tickets on the server and
   checks them against the order database, marking each ticket used once. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api; else root.TICKETS = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const PUBLIC_BASE = "https://aaronsebast.github.io/aaron-event-agency/";
  const DEMO_KEY = "aaron-demo-ticket-key-v1 (public in the prototype; a real launch keeps the key on the server)";
  const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";   // no 0/O/1/I, easy to read out at the door
  const cryptoObj = () => (typeof crypto !== "undefined" && crypto.getRandomValues ? crypto : require("crypto").webcrypto);

  function randomCode(len = 8) { const b = new Uint8Array(len); cryptoObj().getRandomValues(b); let s = ""; for (const x of b) s += ALPHA[x % 32]; return s; }
  const orderCode = () => "AR-" + randomCode(4) + "-" + randomCode(4);
  const ticketId = () => "TK" + randomCode(10);

  const enc = s => new TextEncoder().encode(s);
  function b64u(bytes) { let bin = ""; bytes.forEach(b => { bin += String.fromCharCode(b); }); return (typeof btoa === "function" ? btoa(bin) : Buffer.from(bin, "binary").toString("base64")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function unb64u(s) { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = typeof atob === "function" ? atob(s) : Buffer.from(s, "base64").toString("binary"); return Uint8Array.from(bin, c => c.charCodeAt(0)); }
  async function hmac(text) {
    const c = cryptoObj().subtle; const key = await c.importKey("raw", enc(DEMO_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return b64u(new Uint8Array(await c.sign("HMAC", key, enc(text))).slice(0, 12));
  }

  /* one ticket per admitted guest */
  function makeTickets(order) {
    const out = []; let n = 0; const total = order.items.reduce((a, i) => a + i.qty, 0);
    order.items.forEach(it => { for (let q = 0; q < it.qty; q++) { n++; out.push({ id: ticketId(), tier: it.tier, n, of: total, used: false }); } });
    return out;
  }

  /* the data inside the QR link: short keys keep the code small enough to scan easily */
  function payloadFor(ws, order, t) {
    const E = ws.event.event;
    return { v: 1, t: t.id, o: order.code, e: ws.id, n: E.name, d: E.date, dr: E.doors, vn: [E.venue, E.city || "Riga"].filter(Boolean).join(", "), tz: E.tz || "Europe/Riga", tr: t.tier, h: order.buyer.name, i: t.n + "/" + t.of };
  }
  async function token(payload) { const p = b64u(enc(JSON.stringify(payload))); return "v1." + p + "." + await hmac(p); }
  function base(loc) {
    try { if (loc && /^https?:$/.test(loc.protocol) && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(loc.hostname)) return new URL(".", loc.href).href; } catch (e) {}
    return PUBLIC_BASE;   // a phone can't open localhost or file://, so point scans at the published site
  }
  async function verifyUrl(payload, loc) { return base(loc) + "verify.html#" + await token(payload); }

  async function read(tok) {
    const m = /^v1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(tok || "").trim().replace(/^#/, ""));
    if (!m) return { ok: false, reason: "format" };
    let data; try { data = JSON.parse(new TextDecoder().decode(unb64u(m[1]))); } catch (e) { return { ok: false, reason: "format" }; }
    const good = (await hmac(m[1])) === m[2];
    return { ok: good, reason: good ? "" : "signature", data };
  }

  /* QR as crisp SVG (qrcode-generator, MIT, vendored in assets/vendor/qrcode.js) */
  function qrSvg(text, { size = 220, dark = "#0A0A12", light = "#ffffff", margin = 2, label = "QR code" } = {}) {
    const lib = typeof qrcode !== "undefined" ? qrcode : (typeof require === "function" ? require("./vendor/qrcode.js") : null);
    if (!lib) return "";
    const q = lib(0, "M"); q.addData(text, "Byte"); q.make();
    const n = q.getModuleCount(), tot = n + margin * 2; let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="${esc(label)}"><rect width="${tot}" height="${tot}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }

  /* tickets this browser bought, so a guest can find them again ("My tickets") */
  const MINE = "aaron-my-tickets";
  function remember(entry) { try { const l = JSON.parse(localStorage.getItem(MINE) || "[]").filter(x => x.t !== entry.t); l.unshift(entry); localStorage.setItem(MINE, JSON.stringify(l.slice(0, 200))); } catch (e) {} }
  function mine() { try { return JSON.parse(localStorage.getItem(MINE) || "[]"); } catch (e) { return []; } }

  return { randomCode, orderCode, ticketId, makeTickets, payloadFor, token, verifyUrl, read, qrSvg, remember, mine, base, PUBLIC_BASE };
});
