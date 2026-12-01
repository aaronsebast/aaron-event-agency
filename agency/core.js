// Exact maths for the agency. Pure functions: same code runs in node tests and in the page.
const CORE = (() => {
  const toMin = t => { let [h, m] = t.split(":").map(Number); if (h < 12) h += 24; return h * 60 + m; };
  const fmtMin = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const dayMs = 864e5;
  const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * dayMs).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / dayMs);
  const eur = n => "€" + Math.round(n).toLocaleString("en-US");

  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/); const head = lines.shift().split(",").map(s => s.trim());
    return lines.filter(l => l.trim()).map(l => { const c = l.split(","); const o = {}; head.forEach((h, i) => o[h] = (c[i] ?? "").trim()); return o; });
  }

  function tickets(D) {
    const E = D.event, rows = parseCSV(D.tickets_csv).map(r => ({ ...r, qty: +r.qty }));
    const byTier = {}, byChannel = {}, byDay = {};
    let sold = 0, revenue = 0;
    for (const r of rows) {
      const p = E.tiers[r.tier]?.price ?? 0;
      byTier[r.tier] = byTier[r.tier] || { sold: 0, revenue: 0 }; byTier[r.tier].sold += r.qty; byTier[r.tier].revenue += r.qty * p;
      byChannel[r.channel] = (byChannel[r.channel] || 0) + r.qty;
      byDay[r.date] = (byDay[r.date] || 0) + r.qty; sold += r.qty; revenue += r.qty * p;
    }
    const days = Object.keys(byDay).sort(); const first = days[0], last = days[days.length - 1];
    const series = []; let cum = 0;
    for (let i = 0; i <= daysBetween(first, last); i++) { const dt = addDays(first, i); cum += byDay[dt] || 0; series.push({ date: dt, qty: byDay[dt] || 0, cum }); }
    const last14 = series.slice(-14).reduce((a, s) => a + s.qty, 0), pace = last14 / 14;
    const prev14 = series.slice(-28, -14).reduce((a, s) => a + s.qty, 0);
    const cap = E.capacity, left = Math.max(0, cap - sold);
    const daysToSell = pace > 0 ? Math.ceil(left / pace) : Infinity;
    const selloutDate = isFinite(daysToSell) ? addDays(last, daysToSell) : null;
    const daysLeft = daysBetween(last, E.date);
    const projected = Math.min(cap, Math.round(sold + pace * daysLeft));
    // biggest 4-day window vs average
    let best = { start: first, qty: 0 };
    for (let i = 0; i + 4 <= series.length; i++) { const q = series.slice(i, i + 4).reduce((a, s) => a + s.qty, 0); if (q > best.qty) best = { start: series[i].date, qty: q }; }
    const avg4 = sold / series.length * 4;
    const vip = byTier["VIP"]?.sold || 0, vipLimit = E.tiers.VIP.limit;
    const vipPace14 = rows.filter(r => r.tier === "VIP" && daysBetween(r.date, last) < 14).reduce((a, r) => a + r.qty, 0) / 14;
    const vipProjected = Math.min(vipLimit, Math.round(vip + vipPace14 * daysLeft));
    const channels = Object.entries(byChannel).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ channel: k, qty: v, share: v / sold }));
    return { sold, revenue, left, cap, pct: sold / cap, byTier, channels, series, first, last, pace, last14, prev14, daysLeft, daysToSell, selloutDate,
      projected, sellsOut: selloutDate && selloutDate <= E.date, spike: { start: best.start, end: addDays(best.start, 3), qty: best.qty, x: best.qty / avg4 },
      vip: { sold: vip, limit: vipLimit, pace14: vipPace14, projected: vipProjected, unsold: vipLimit - vipProjected } };
  }

  function bookings(D, today) {
    const V = D.venue, list = D.bookings, issues = [];
    const end = toMin(V.music_end);
    list.forEach(b => {
      if (!b.contract_signed) issues.push({ act: b.act, sev: "high", what: b.contract_sent ? `Contract not signed (sent ${b.contract_sent}, ${daysBetween(b.contract_sent, today)} days ago)` : "Contract not sent yet" });
      if (!b.rider_received) issues.push({ act: b.act, sev: "medium", what: "Technical rider missing" });
      if (/not booked|needed/i.test(b.travel || "")) issues.push({ act: b.act, sev: "medium", what: b.travel });
    });
    const sets = list.map(b => ({ act: b.act, s: toMin(b.set[0]), e: toMin(b.set[1]) })).sort((a, b) => a.s - b.s);
    for (let i = 1; i < sets.length; i++) if (sets[i].s < sets[i - 1].e) issues.push({ act: `${sets[i - 1].act} / ${sets[i].act}`, sev: "high", what: `Sets overlap by ${sets[i - 1].e - sets[i].s} min (${fmtMin(sets[i].s)}–${fmtMin(sets[i - 1].e)})` });
    sets.forEach(s => { if (s.e > end) issues.push({ act: s.act, sev: "high", what: `Set ends ${fmtMin(s.e)}, ${s.e - end} min after the ${V.music_end} music cut-off` }); });
    const fees = list.reduce((a, b) => a + b.fee_eur, 0), deposits = list.reduce((a, b) => a + b.deposit_paid_eur, 0);
    return { issues, sets: sets.map(s => ({ act: s.act, start: fmtMin(s.s), end: fmtMin(s.e) })), fees, deposits, outstanding: fees - deposits,
      signed: list.filter(b => b.contract_signed).length, total: list.length };
  }

  function checkCopy(drafts, E) {
    return drafts.map(t => {
      const low = (t.text || "").toLowerCase();
      const banned = E.must_not_say.filter(p => low.includes(p));
      return { channel: t.channel, chars: (t.text || "").length, hasLink: low.includes(E.link.toLowerCase()), banned, ok: !banned.length && low.includes(E.link.toLowerCase()) };
    });
  }

  function sponsors(D) {
    const rows = parseCSV(D.sponsors_csv), seen = new Set(), clean = [], dropped = [];
    for (const r of rows) {
      const email = (r.email || "").trim().toLowerCase(), name = (r.contact || "").trim().replace(/\s+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) { dropped.push({ company: r.company, why: "invalid email" }); continue; }
      if (seen.has(email)) { dropped.push({ company: r.company, why: "duplicate" }); continue; }
      seen.add(email); clean.push({ ...r, email, contact: name, confirmed: /confirmed/i.test(r.note) });
    }
    return { clean, dropped, prospects: clean.filter(c => !c.confirmed) };
  }

  function validateRunOfShow(items, V) {
    const errs = []; const sorted = [...items].map(i => ({ ...i, s: toMin(i.start), e: toMin(i.end) }));
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].s < sorted[i - 1].s) errs.push(`"${sorted[i].item}" is out of order`);
      if (sorted[i].music && sorted[i - 1].music && sorted[i].s < sorted[i - 1].e) errs.push(`"${sorted[i - 1].item}" overlaps "${sorted[i].item}"`);
    }
    const end = toMin(V.music_end), lastMusic = sorted.filter(x => x.music).reduce((a, x) => Math.max(a, x.e), 0);
    if (lastMusic > end) errs.push(`Music runs to ${fmtMin(lastMusic)}, after the ${V.music_end} cut-off`);
    const doors = sorted.find(x => /doors/i.test(x.item));
    if (doors && doors.start !== V.doors) errs.push(`Doors at ${doors.start}, brief says ${V.doors}`);
    return { ok: !errs.length, errs, lastMusic: fmtMin(lastMusic) };
  }

  function safety(D, T) {
    const V = D.venue, att = Math.max(T.projected, T.sold);
    const need = Math.ceil(V.capacity / V.guard_ratio) + V.extra_guards_entrances, gap = Math.max(0, need - V.guards_booked);
    const entry = lanes => {
      const rate = lanes * V.guests_per_lane_per_min, arrivals = Math.round(att * V.peak_arrival_share), per = arrivals / 60;
      const backlog = Math.max(0, Math.round((per - rate) * 60)), wait = Math.round(backlog / rate);
      return { lanes, rate, arrivals, backlog, wait, clearBy: fmtMin(toMin("23:00") + wait) };
    };
    const now = entry(V.entrances); let fix = now;
    for (let l = V.entrances; l <= V.entrances + 3; l++) { fix = entry(l); if (fix.wait <= 30) break; }
    return { attendance: att, need, booked: V.guards_booked, gap, extraCost: gap * V.guard_hours * V.guard_rate_eur, entry: now, fix,
      extraLanes: fix.lanes - now.lanes, laneCost: (fix.lanes - now.lanes) * (V.lane_staff_cost_eur || 0), overCapacity: T.projected > V.capacity };
  }

  function budget(D, T, B, S) {
    const V = D.venue, E = D.event;
    const secPlan = V.guards_booked * V.guard_hours * V.guard_rate_eur, secFix = S.need * V.guard_hours * V.guard_rate_eur;
    const base = D.budget.costs.map(([k, v]) => [k, v]);
    const costsNow = [...base, ["Artist fees", B.fees], ["Security (" + V.guards_booked + " guards)", secPlan]];
    const costsFix = [...base, ["Artist fees", B.fees], ["Security (" + S.need + " guards)", secFix], ...(S.laneCost ? [["Extra entry lane staff", S.laneCost]] : [])];
    const sum = a => a.reduce((x, [, v]) => x + v, 0);
    const sponsor = D.budget.sponsors_confirmed.reduce((a, [, v]) => a + v, 0);
    const reg = E.tiers.Regular.price, vipP = E.tiers.VIP.price;
    // forecast: remaining places sold at the recent tier mix
    const vipLeft = T.vip.limit - T.vip.sold, left = T.left;
    const fullRevenue = T.revenue + vipLeft * vipP + (left - vipLeft) * reg;
    const projRevenue = T.revenue + (T.vip.projected - T.vip.sold) * vipP + Math.max(0, T.projected - T.sold - (T.vip.projected - T.vip.sold)) * reg;
    const totalNow = sum(costsNow), totalFix = sum(costsFix);
    const gapToBreakEven = Math.max(0, totalFix - sponsor - T.revenue);
    const ticketsToBreakEven = Math.ceil(gapToBreakEven / reg);
    const beDays = T.pace > 0 ? Math.ceil(ticketsToBreakEven / T.pace) : Infinity;
    const beDate = isFinite(beDays) ? addDays(T.last, beDays) : null;
    const weekBefore = addDays(E.date, -7);
    return { costsNow, costsFix, totalNow, totalFix, sponsor, ticketRevenue: T.revenue, fullRevenue, projRevenue,
      profitFull: fullRevenue + sponsor - totalFix, profitProj: projRevenue + sponsor - totalFix, gapToBreakEven, ticketsToBreakEven, beDate,
      beOnTarget: beDate && beDate <= weekBefore, weekBefore, extraFromFixes: totalFix - totalNow };
  }

  function computeAll(D, today) {
    const T = tickets(D), B = bookings(D, today), Sp = sponsors(D), S = safety(D, T), Bu = budget(D, T, B, S);
    return { T, B, Sp, S, Bu };
  }
  return { computeAll, tickets, bookings, sponsors, safety, budget, checkCopy, validateRunOfShow, toMin, fmtMin, eur, addDays, daysBetween, parseCSV };
})();
if (typeof module !== "undefined") module.exports = CORE;
