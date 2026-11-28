// Reads the event's files from data/ into one object, and (optionally) adds made-up daily sales
// so the demo has fresh numbers every morning.
const fs = require("fs");
const path = require("path");
const CORE = require("./core");

function loadData(root) {
  const f = n => fs.readFileSync(path.join(root, "data", n), "utf8");
  const j = n => JSON.parse(f(n));
  return { event: j("event.json"), brief: f("brief.md").trim(), tickets_csv: f("tickets.csv"), bookings: j("bookings.json"),
    venue: j("venue.json"), budget: j("budget.json"), sponsors_csv: f("sponsors.csv") };
}

// Small seeded random so the same date always gives the same numbers.
function rand(seed) { let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Adds rows for every day after the last sale up to yesterday. Returns the number of tickets added.
function simulateSales(root, today) {
  const D = loadData(root), rows = CORE.parseCSV(D.tickets_csv);
  let last = rows.map(r => r.date).sort().at(-1), sold = rows.reduce((a, r) => a + +r.qty, 0);
  let vip = rows.filter(r => r.tier === "VIP").reduce((a, r) => a + +r.qty, 0);
  const cap = D.event.capacity, vipLimit = D.event.tiers.VIP.limit, add = [];
  for (let d = CORE.addDays(last, 1); d < today && d < D.event.date && sold < cap; d = CORE.addDays(d, 1)) {
    const r = rand(d);
    for (const [ch, base] of [["Website", 7], ["Instagram link", 4], ["Student union", 3]]) {
      let q = Math.min(cap - sold, Math.round(base * (0.6 + r() * 0.8)));
      if (q <= 0) continue;
      if (ch === "Website" && vip < vipLimit && r() < 0.5) { add.push([d, ch, "VIP", 1]); vip++; sold++; q--; }
      if (q > 0) { add.push([d, ch, "Regular", q]); sold += q; }
    }
  }
  if (!add.length) return 0;
  const csv = D.tickets_csv.replace(/\s*$/, "\n") + add.map(r => r.join(",")).join("\n") + "\n";
  fs.writeFileSync(path.join(root, "data", "tickets.csv"), csv);
  return add.reduce((a, r) => a + r[3], 0);
}

module.exports = { loadData, simulateSales };
