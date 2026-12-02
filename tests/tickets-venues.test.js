// Ticket QR links (sign, verify, tamper) and the Riga venue directory.
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../docs/assets/ticketing.js");
const V = require("../docs/assets/venues.js");

const ws = { id: "northern-lights", event: { event: { name: "Northern Lights", date: "2027-01-20", doors: "19:00", venue: "Hanzas Perons", city: "Riga", tz: "Europe/Riga" } } };
const order = { code: T.orderCode(), buyer: { name: "Anna Bērziņa" }, items: [{ tier: "Regular", qty: 2 }, { tier: "VIP", qty: 1 }] };

test("one unique ticket per guest, codes avoid look-alike characters", () => {
  const tk = T.makeTickets(order);
  assert.equal(tk.length, 3);
  assert.equal(new Set(tk.map(t => t.id)).size, 3);
  tk.forEach(t => assert.match(t.id, /^TK[2-9A-HJ-NP-Z]{10}$/));
  assert.match(order.code, /^AR-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.deepEqual(tk.map(t => t.n + "/" + t.of), ["1/3", "2/3", "3/3"]);
});

test("a signed ticket link verifies and carries the ticket data", async () => {
  const [t] = T.makeTickets(order);
  const url = await T.verifyUrl(T.payloadFor(ws, order, t), null);
  assert.ok(url.startsWith(T.PUBLIC_BASE + "verify.html#v1."));
  const r = await T.read(url.split("#")[1]);
  assert.equal(r.ok, true);
  assert.equal(r.data.t, t.id); assert.equal(r.data.o, order.code); assert.equal(r.data.h, "Anna Bērziņa");
});

test("an edited or made-up ticket link is rejected", async () => {
  const [t] = T.makeTickets(order);
  const tok = await T.token(T.payloadFor(ws, order, t));
  const [v, p, sig] = tok.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, "base64url").toString()), tr: "VIP" })).toString("base64url");
  assert.equal((await T.read(`${v}.${forged}.${sig}`)).ok, false);
  assert.equal((await T.read(`${v}.${p}.AAAAAAAAAAAAAAAA`)).ok, false);
  assert.equal((await T.read("hello")).reason, "format");
});

test("ticket QR renders as an SVG", () => {
  const svg = T.qrSvg("https://aaronsebast.github.io/aaron-event-agency/verify.html#v1.x.y", { size: 120 });
  assert.match(svg, /^<svg[^>]+viewBox="0 0 \d+ \d+"/);
  assert.ok(svg.includes("<path d=\"M"));
});

test("published links never point at localhost", () => {
  assert.equal(T.base({ protocol: "http:", hostname: "localhost", href: "http://localhost:8080/tickets.html" }), T.PUBLIC_BASE);
  assert.equal(T.base({ protocol: "file:", hostname: "", href: "file:///x/tickets.html" }), T.PUBLIC_BASE);
  assert.equal(T.base({ protocol: "https:", hostname: "example.org", href: "https://example.org/a/tickets.html" }), "https://example.org/a/");
});

test("venue directory: real listings are labelled, samples use example.com", () => {
  assert.ok(V.list.length >= 30);
  assert.equal(new Set(V.list.map(v => v.id)).size, V.list.length);
  for (const v of V.list) {
    assert.ok(V.TYPES[v.type], v.id + " type");
    assert.ok(v.capacity > 0 && v.rate.lo > 0 && v.rate.hi >= v.rate.lo, v.id + " numbers");
    if (v.kind === "sample") { assert.match(v.contact.email, /\.example\.com$/); assert.match(V.rateLabel(v), /sample/); }
    else { assert.equal(v.kind, "listed"); assert.ok(v.source, v.id + " source"); assert.match(V.rateLabel(v), /estimate/); }
  }
});

test("venue search filters by type, size and text", () => {
  const clubs = V.search({ type: "club" });
  assert.ok(clubs.length && clubs.every(v => v.type === "club"));
  assert.ok(V.search({ minCap: 1000 }).every(v => v.capacity >= 1000));
  assert.ok(V.search({ kind: "sample" }).every(v => v.kind === "sample"));
});

test("booking email carries one-click approve and decline links", () => {
  const v = V.search({ kind: "sample" })[0];
  const w = { id: "x", plan: "studio", customer: { name: "Dana", company: "" }, event: { event: { name: "Test Night", date: "2027-02-01", doors: "20:00", curfew: "02:00", capacity: 200, genre: "Club night" }, venue: { music_end: "01:30" } } };
  const d = V.bookingDraft(w, v, { approve: "https://x/venue-reply.html#tok.yes", decline: "https://x/venue-reply.html#tok.no" });
  assert.ok(d.subject.includes("Test Night"));
  assert.ok(d.body.includes("https://x/venue-reply.html#tok.yes") && d.body.includes("https://x/venue-reply.html#tok.no"));
});

test("website copies of the engine match agency/", () => {
  const fs = require("fs"), path = require("path");
  for (const f of ["core.js", "automation.js"]) assert.equal(fs.readFileSync(path.join(__dirname, "../docs/assets", f), "utf8"), fs.readFileSync(path.join(__dirname, "../agency", f), "utf8"), f);
});

test("every website translation row has all six languages", () => {
  global.window = {}; require("../docs/assets/lang-data.js"); const D = global.window.LANG_DATA;
  assert.deepEqual(D.order, ["lv", "ru", "uk", "de", "fr", "es"]);
  for (const [en, row] of [...Object.entries(D.t), ...Object.entries(D.split)]) { assert.equal(row.length, 6, en); row.forEach(x => assert.ok(x && x.trim(), en)); }
  for (const row of Object.values(D.split)) row.forEach(x => assert.match(x, /\*.+\*/));
});
