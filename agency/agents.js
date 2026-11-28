// The eight agents: who they are, what they are asked, and how their work is checked.
// Code (core.js) does every number. The AI only writes and judges.
const CORE = require("./core");
const eur = CORE.eur;
const nice = iso => iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "n/a";

const AGENTS = [
  { id: "ticket",  n: "I",    name: "Box Office Analyst",        role: "Ticket sales & forecast",       kit: "ad-manager-employee" },
  { id: "booking", n: "II",   name: "Artist Liaison",            role: "Contracts, riders, set times",  kit: "sales-employee" },
  { id: "promo",   n: "III",  name: "Promo Writer",              role: "Posts, stories, newsletter",    kit: "social-media-employee" },
  { id: "sponsor", n: "IV",   name: "Sponsorship Lead",          role: "Leads, scoring, pitches",       kit: "sales-employee" },
  { id: "venue",   n: "V",    name: "Venue & Logistics Planner", role: "Run-of-show",                   kit: "gtm-engineer" },
  { id: "safety",  n: "VI",   name: "Crowd Safety Planner",      role: "Guards, entry, capacity",       kit: "customer-satisfaction-employee" },
  { id: "budget",  n: "VII",  name: "Budget Controller",         role: "P&L and break-even",            kit: "ad-manager-employee" },
  { id: "pm",      n: "VIII", name: "Event Producer",            role: "Project manager",               kit: "chief-of-staff" },
];
const NAME = Object.fromEntries(AGENTS.map(a => [a.id, a.name]));

function house(today) {
  return `You work in AARON, a small AI event production agency. The event is fictional and the facts below are the only truth: never invent numbers, names or dates. Write in plain, warm, natural English like a capable colleague, short sentences, no hype words, no emoji, no headings. Use **bold** only for the key figures. Today is ${today}.`;
}

function keyFacts(c) {
  const E = c.D.event, T = c.R.T, Bu = c.R.Bu, S = c.R.S;
  return `KEY FACTS (computed by code, always correct): event ${E.name} on ${new Date(E.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} (${E.date}) at ${E.venue}, doors ${E.doors}, music ends ${c.D.venue.music_end}, capacity ${E.capacity}. Sold ${T.sold} (${eur(T.revenue)} ticket revenue), ${T.left} left, selling about ${T.pace.toFixed(1)} a day, sell-out forecast ${T.selloutDate || "not before the event"}. VIP ${T.vip.sold}/${T.vip.limit}. Safety plans for ${S.attendance} guests (the forecast attendance, not tickets sold today). Guards needed ${S.need}, booked ${S.booked}. Peak entry wait ${S.entry.wait} min with ${S.entry.lanes} lanes, ${S.fix.wait} min with ${S.fix.lanes}. Costs with safety fixes ${eur(Bu.totalFix)}, income so far ${eur(Bu.ticketRevenue + Bu.sponsor)}, break-even forecast ${Bu.gapToBreakEven <= 0 ? "reached" : Bu.beDate}.`;
}

// ctx = { D, R, out, checks, today }
const STEPS = {
  ticket: {
    task: c => `Ticket sales report: ${c.R.T.sold}/${c.R.T.cap} sold, sell-out forecast ${nice(c.R.T.selloutDate)}`,
    prompt: c => { const { series, ...t } = c.R.T;
      return `${house(c.today)}\nYou are the Box Office Analyst. Write a 150-200 word ticket sales update for the producer from these computed facts. Cover: sold and revenue, the recent pace and the forecast sell-out date, the biggest spike (the line-up was announced on 15 Nov), channel split, and VIP. End with 2 short bullet recommendations.\nEVENT BRIEF:\n${c.D.brief}\nCOMPUTED FACTS (JSON):\n${JSON.stringify({ ...t, recent_days: series.slice(-14).map(s => [s.date, s.qty]) })}`; },
  },
  booking: {
    task: c => `Booking check: ${c.R.B.total} acts, ${c.R.B.issues.length} issues found`,
    prompt: c => `${house(c.today)}\nYou are the Artist Liaison. Write a 140-190 word booking status for the producer: what is fine, what is missing, the set-time problems, money still owed, and 2-3 next steps as bullets.\nBOOKINGS: ${JSON.stringify(c.D.bookings)}\nCODE FOUND: ${JSON.stringify(c.R.B)}\nMusic must end ${c.D.venue.music_end}.`,
  },
  promo: {
    json: true,
    task: c => { const k = c.checks.promo || []; return `Wrote ${k.length} promo drafts; code check: ${k.filter(x => !x.ok).length} flagged`; },
    prompt: c => `${house(c.today)}\nYou are the Promo Writer. Write 6 short promo drafts, one for each channel: Instagram post, Instagram story, Facebook event update, Email newsletter (start with "Subject: ..."), Student union post, SMS reminder. Every draft must include the link ${c.D.event.link}. Never use these phrases: ${c.D.event.must_not_say.join(", ")}. Tone: elegant, exciting, a little mysterious, never pushy. VIP is selling slowly, so give VIP (balcony access and fast entry) a gentle push in at least two drafts. Tickets left: ${c.R.T.left}.\nEVENT BRIEF:\n${c.D.brief}\nReturn JSON only: {"drafts":[{"channel":"...","text":"..."}]}`,
  },
  sponsor: {
    json: true,
    task: c => `Cleaned ${CORE.parseCSV(c.D.sponsors_csv).length} sponsor leads (${c.R.Sp.dropped.length} dropped), scored ${c.R.Sp.prospects.length}, drafted 1 pitch`,
    prompt: c => `${house(c.today)}\nYou are the Sponsorship Lead. Use only these event details: ${keyFacts(c)}\nScore each prospect 1-10 for fit with this event and its audience, with a one-sentence reason. Then write a short, friendly pitch email (under 170 words, signed "Aaron, Northern Lights Night") to the best prospect, proposing something concrete and low-risk for them.\nAUDIENCE: students and young professionals aged 20-35 in Riga.\nALREADY CONFIRMED: ${JSON.stringify(c.D.budget.sponsors_confirmed)}\nPROSPECTS (cleaned by code): ${JSON.stringify(c.R.Sp.prospects.map(({ company, contact, email, category, audience, past_events, note }) => ({ company, contact, email, category, audience, past_events, note })))}\nReturn JSON only: {"scores":[{"company":"...","score":0,"why":"..."}],"pitch":{"to":"email","subject":"...","body":"..."}}`,
  },
  venue: {
    json: true,
    task: c => { const v = c.checks.venue; return `Built run-of-show, music ends ${v?.lastMusic || "?"}; code check ${v?.ok ? "passed" : "failed"}`; },
    prompt: c => `${house(c.today)}\nYou are the Venue & Logistics Planner. Build the full run-of-show for the day, from load-in (${c.D.venue.load_in}) to load-out. Doors at ${c.D.venue.doors}. All music must end by ${c.D.venue.music_end}; venue closes ${c.D.event.curfew}. Fix the set-time problems the Artist Liaison found, without dropping any act; keep the headliner as long as reasonable. Include staff briefing, security briefing, last entry at 01:00, and house lights up. Mark live music items with "music": true. Times in HH:MM, listed in time order.\nSETS AS BOOKED: ${JSON.stringify(c.R.B.sets)}\nPROBLEMS: ${JSON.stringify(c.R.B.issues.filter(i => /overlap|cut-off/.test(i.what)))}\nReturn JSON only: {"run_of_show":[{"start":"HH:MM","end":"HH:MM","item":"...","owner":"...","music":true}],"notes":"2-4 sentences on what you changed and why"}`,
  },
  safety: {
    task: c => `Safety plan: ${c.R.S.need} guards needed (${c.R.S.booked} booked), entry wait ${c.R.S.entry.wait}→${c.R.S.fix.wait} min with ${c.R.S.fix.lanes} lanes`,
    prompt: c => `${house(c.today)}\nYou are the Crowd Safety Planner. Write a 160-210 word safety plan for the producer from these computed facts: security staffing, the entry queue at peak and the fix, and 2-3 other practical points as bullets (capacity count, no re-entry after 01:00, cloakroom). The venue is in Riga in December, so a long outdoor queue matters.\nVENUE RULES: ${JSON.stringify(c.D.venue)}\nCOMPUTED: ${JSON.stringify(c.R.S)}\nTicket forecast: ${c.R.T.sellsOut ? "sell-out by " + c.R.T.selloutDate : "projected " + c.R.T.projected}.`,
  },
  budget: {
    task: c => `Budget: costs ${eur(c.R.Bu.totalFix)}, break-even ${c.R.Bu.gapToBreakEven <= 0 ? "reached" : "forecast " + nice(c.R.Bu.beDate)}`,
    prompt: c => `${house(c.today)}\nYou are the Budget Controller. Write a 150-200 word budget update for the producer from these computed figures: costs now vs with the safety fixes, income so far, what is still needed to break even and when, the profit forecast, and 2 things to watch as bullets.\nCOMPUTED: ${JSON.stringify(c.R.Bu)}\nArtist fees still unpaid: ${eur(c.R.B.outstanding)}. Regular ticket ${eur(c.D.event.tiers.Regular.price)}, VIP ${eur(c.D.event.tiers.VIP.price)}.`,
  },
};

function pmPrompt(c) {
  return `${house(c.today)}\nYou are the Event Producer, the project manager.\n${keyFacts(c)}\nJudge every output against these key facts: flag an agent only when it states something that contradicts them, breaks the rules in the brief, or misses something important. A sell-out forecast before the event date is normal, not a contradiction. Please audit the work of your seven agents below. For each, give a verdict "Approved", "Needs review" or "Redo" and a one-sentence note (flag anything that breaks the event's rules or contradicts the computed numbers; code-check results are included). Then link findings across agents (how one agent's result changes another's), list risks, and give next actions with owner (agent role or "Producer") and a due date.\nCODE CHECKS: ${JSON.stringify({ promo: c.checks.promo, venue: c.checks.venue })}\nOUTPUTS: ${JSON.stringify(c.out).slice(0, 14000)}\nReturn JSON only: {"headline":"one sentence for the producer","agent_reviews":[{"agent":"ticket|booking|promo|sponsor|venue|safety|budget","verdict":"...","note":"..."}],"links":["..."],"risks":["..."],"next_actions":[{"owner":"...","action":"...","due":"..."}]}\nWrite every JSON text value as plain text: no markdown, no asterisks.`;
}

// Code checks on the AI's output. Returns a log line and sets c.checks[id].flag when something is wrong.
// Gemini sometimes returns a bare list instead of {"drafts": [...]}; accept both shapes.
// Gemini sometimes puts **bold** inside JSON text; strip it so emails and tables stay clean.
function stripStars(v) {
  if (typeof v === "string") return v.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*\*/g, "");
  if (Array.isArray(v)) return v.map(stripStars);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stripStars(x)]));
  return v;
}

function normalise(id, o) {
  if (o && typeof o === "object") o = stripStars(o);
  if (id === "promo" && Array.isArray(o)) return { drafts: o };
  if (id === "venue" && Array.isArray(o)) return { run_of_show: o, notes: "" };
  if (id === "promo" && o && !o.drafts) { const k = Object.keys(o).find(k => Array.isArray(o[k])); if (k) return { drafts: o[k] }; }
  if (id === "venue" && o && !o.run_of_show) { const k = Object.keys(o).find(k => Array.isArray(o[k])); if (k) return { run_of_show: o[k], notes: o.notes || "" }; }
  return o;
}

function codeCheck(id, c) {
  c.out[id] = normalise(id, c.out[id]);
  const o = c.out[id];
  if (id === "promo") {
    const k = CORE.checkCopy(o?.drafts || [], c.D.event); k.flag = k.some(x => !x.ok) || k.length < 6; c.checks.promo = k;
    return k.flag ? `code check: ${k.filter(x => !x.ok).length} draft(s) flagged (${[...new Set(k.flatMap(x => x.banned))].join(", ") || "missing link"})` : "code check: all drafts pass";
  }
  if (id === "venue") {
    const v = CORE.validateRunOfShow(o?.run_of_show || [], c.D.venue); v.flag = !v.ok; c.checks.venue = v;
    return v.ok ? `code check: passes, music ends ${v.lastMusic}` : "code check failed: " + v.errs.join("; ");
  }
  if (id === "sponsor") {
    const ok = Array.isArray(o?.scores) && !!o?.pitch?.body; c.checks.sponsor = { flag: !ok };
    return ok ? `scored ${o.scores.length}, pitch to ${o.pitch.to}` : "missing scores or pitch";
  }
  return null;
}

function finalStatus(id, c, failed) {
  if (failed) return "Failed";
  const base = c.checks[id]?.flag ? "Completed - needs review" : "Completed";
  const r = (c.out.pm?.agent_reviews || []).find(x => x.agent === id || x.agent === NAME[id]);
  if (r && /redo/i.test(r.verdict)) return "Redo requested";
  if (r && /review/i.test(r.verdict)) return "Completed - needs review";
  return base;
}

module.exports = { AGENTS, NAME, STEPS, pmPrompt, codeCheck, finalStatus, nice, normalise, keyFacts };
