#!/usr/bin/env node
// Runs the whole agency once: 7 specialists, then the Event Producer, then the ledger and the brief.
// Usage:  node agency/run.js            (uses GEMINI_API_KEY, or ANTHROPIC_API_KEY, or a dry run)
// Env:    SHEET_WEBHOOK_URL, SHEET_TOKEN   -> write the ledger and email the brief through Apps Script
//         SHEET_URL, DASHBOARD_URL         -> links inside the email
//         SIMULATE_SALES=1                 -> add made-up ticket sales for the days since the last run
const fs = require("fs");
const path = require("path");
const CORE = require("./core");
const { AGENTS, STEPS, pmPrompt, codeCheck, finalStatus, normalise } = require("./agents");
const { ask, provider } = require("./llm");
const { compose } = require("./brief");
const { loadData, simulateSales } = require("./data");

const ROOT = path.join(__dirname, "..");
const TZ = "Europe/Riga";
const stamp = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
};
const say = (who, msg) => console.log(`${stamp().slice(11)}  ${who.padEnd(26)} ${msg}`);

async function postSheet(body) {
  const url = process.env.SHEET_WEBHOOK_URL, token = process.env.SHEET_TOKEN;
  if (!url) return { ok: false, skipped: true };
  const res = await fetch(url, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ token, ...body }) });
  const txt = await res.text();
  try { return JSON.parse(txt); } catch { return { ok: false, error: `HTTP ${res.status}: not JSON (is the web app deployed with access "Anyone"?)` }; }
}

async function main() {
  const examples = JSON.parse(fs.readFileSync(path.join(__dirname, "examples.json"), "utf8"));
  const today = stamp().slice(0, 10);
  if (process.env.SIMULATE_SALES === "1") {
    const added = simulateSales(ROOT, today);
    if (added) console.log(`Simulated ${added} new ticket sales up to yesterday.`);
  }
  const D = loadData(ROOT);
  const lastSale = CORE.parseCSV(D.tickets_csv).map(r => r.date).sort().at(-1);
  const reportDate = process.env.REPORT_DATE || (process.env.SIMULATE_SALES === "1" ? today : CORE.addDays(lastSale, 1));
  const R = CORE.computeAll(D, reportDate);
  const mode = provider();
  const c = { D, R, out: {}, checks: {}, today: reportDate };
  const failed = {}, ledger = [];
  let model = mode;
  console.log(`\nAARON AI Event Production Agency · ${D.event.name} · report date ${reportDate} · ${mode}\n`);

  for (const a of AGENTS.slice(0, 7)) {
    const st = STEPS[a.id];
    say(a.name, "working…");
    try {
      const r = await ask(a.id, st.prompt(c), { json: !!st.json, examples });
      c.out[a.id] = r.value; model = r.model;
      const msg = codeCheck(a.id, c);
      say(a.name, msg ? "done · " + msg : "done");
    } catch (e) {
      failed[a.id] = true; say(a.name, "FAILED · " + e.message);
      if (/API key/.test(e.message)) throw e;
    }
    ledger.push({ ts: stamp(), agent: a.name, task: st.task(c), status: "", id: a.id });
  }

  say("Event Producer", `auditing ${Object.keys(c.out).length} outputs…`);
  try { c.out.pm = normalise("pm", (await ask("pm", pmPrompt(c), { json: true, examples })).value); }
  catch (e) { c.out.pm = null; say("Event Producer", "review FAILED · " + e.message); }
  ledger.forEach(r => { r.status = finalStatus(r.id, c, failed[r.id]); });
  const flagged = ledger.filter(r => r.status !== "Completed");
  ledger.push({ ts: stamp(), agent: "Event Producer", task: `Reviewed 7 outputs, ${flagged.length} flagged for review`, status: c.out.pm ? "Completed" : "Failed", id: "pm" });

  // email the brief through the Apps Script bridge, then write every row to the sheet
  const brief = compose({ D, R, out: c.out, ledger, today: reportDate, mode, dashboardUrl: process.env.DASHBOARD_URL, sheetUrl: process.env.SHEET_URL });
  let sent = { ok: false, skipped: true };
  try { sent = await postSheet({ action: "brief", subject: brief.subject, html: brief.html, text: brief.text, date: reportDate }); }
  catch (e) { sent = { ok: false, error: e.message }; }
  const briefStatus = sent.skipped ? "Not sent (no sheet connected)" : sent.ok ? "Sent" : "Failed: " + sent.error;
  ledger.push({ ts: stamp(), agent: "Event Producer", task: `Producer's brief emailed${sent.to ? " to " + sent.to : ""}`, status: briefStatus, id: "pm" });
  say("Event Producer", "brief: " + briefStatus);

  let logged = { ok: false, skipped: true };
  try { logged = await postSheet({ action: "log", rows: ledger.map(r => [r.ts, r.agent, r.task, mode === "dry-run" ? r.status + " (dry run)" : r.status]) }); }
  catch (e) { logged = { ok: false, error: e.message }; }
  say("Event Producer", logged.skipped ? "ledger: no sheet connected, saved to files only" : logged.ok ? `ledger: ${logged.added} rows written to the Google Sheet` : "ledger FAILED · " + logged.error);

  // save the run for the dashboard (docs/) and the history (runs/)
  const run = { agency: "AARON AI Event Production Agency", ran_at: stamp(), report_date: reportDate, mode, model, data: D, outputs: c.out, checks: c.checks, ledger, brief: { subject: brief.subject, text: brief.text } };
  fs.mkdirSync(path.join(ROOT, "docs", "data"), { recursive: true });
  fs.mkdirSync(path.join(ROOT, "runs"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "docs", "data", "latest.json"), JSON.stringify(run, null, 1));
  fs.writeFileSync(path.join(ROOT, "runs", `${reportDate}.json`), JSON.stringify(run, null, 1));
  fs.writeFileSync(path.join(ROOT, "runs", `${reportDate}-brief.html`), brief.html);

  console.log("\n" + "─".repeat(70));
  ledger.forEach(r => console.log(`${r.ts} | ${r.agent.padEnd(26)} | ${r.status}`));
  console.log("─".repeat(70) + "\n" + (c.out.pm?.headline || "") + "\n");

  const agentFails = Object.keys(failed).length;
  if (agentFails === 7 || (!sent.skipped && !sent.ok) || (!logged.skipped && !logged.ok)) process.exitCode = 1;
}

main().catch(e => { console.error("\nThe run stopped: " + e.message); process.exitCode = 1; });
