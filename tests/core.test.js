// The maths and the checks must be exact. These run before every daily run on GitHub.
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const fs = require("fs");
const CORE = require("../agency/core");
const { loadData } = require("../agency/data");

const ROOT = path.join(__dirname, "..");
const ex = JSON.parse(fs.readFileSync(path.join(ROOT, "agency", "examples.json"), "utf8"));
const base = () => { const D = loadData(ROOT); D.tickets_csv = D.tickets_csv.split("\n").filter(l => !l || l < "2026-11-28" || l.startsWith("date")).join("\n"); return D; };

test("ticket totals and forecast", () => {
  const T = CORE.tickets(base());
  assert.strictEqual(T.sold, 453); assert.strictEqual(T.revenue, 13425);
  assert.strictEqual(T.byTier["Early bird"].sold, 150);
  assert.strictEqual(T.selloutDate, "2026-12-07");
  assert.strictEqual(T.vip.sold, 13);
});

test("booking problems are found", () => {
  const B = CORE.bookings(base(), "2026-11-28");
  assert.ok(B.issues.some(i => /overlap by 15 min/.test(i.what)));
  assert.ok(B.issues.some(i => /15 min after the 02:45/.test(i.what)));
  assert.ok(B.issues.some(i => i.act === "Mira Vale" && /18 days/.test(i.what)));
  assert.strictEqual(B.outstanding, 3000);
});

test("sponsor CSV is cleaned", () => {
  const S = CORE.sponsors(base());
  assert.deepStrictEqual(S.dropped.map(d => d.why).sort(), ["duplicate", "invalid email"]);
  assert.strictEqual(S.prospects.length, 5);
  assert.ok(S.clean.some(c => c.contact === "Marta Liepa" && c.email === "marta@nordlight.example.com"));
});

test("safety and budget", () => {
  const R = CORE.computeAll(base(), "2026-11-28");
  assert.strictEqual(R.S.need, 8); assert.strictEqual(R.S.gap, 2); assert.strictEqual(R.S.extraCost, 400);
  assert.strictEqual(R.S.entry.wait, 45); assert.strictEqual(R.S.fix.lanes, 3); assert.strictEqual(R.S.fix.wait, 10);
  assert.strictEqual(R.Bu.totalFix, 15450); assert.strictEqual(R.Bu.ticketsToBreakEven, 48); assert.strictEqual(R.Bu.beDate, "2026-11-30");
});

test("promo check catches banned phrases and missing links", () => {
  const D = base();
  const c = CORE.checkCopy(ex.promo.drafts, D.event);
  assert.deepStrictEqual(c.filter(x => !x.ok).map(x => x.channel), ["SMS reminder"]);
  assert.strictEqual(CORE.checkCopy([{ channel: "x", text: "no link here" }], D.event)[0].ok, false);
});

test("run-of-show validation", () => {
  const D = base();
  assert.ok(CORE.validateRunOfShow(ex.venue.run_of_show, D.venue).ok);
  const bad = CORE.validateRunOfShow([{ start: "22:00", end: "01:00", item: "A", music: true }, { start: "00:30", end: "03:00", item: "B", music: true }], D.venue);
  assert.ok(!bad.ok); assert.strictEqual(bad.errs.length, 2);
});
