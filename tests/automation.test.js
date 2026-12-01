// The automation rules: reminders every 5 days, escalation after 2, approvals by mode, reports.
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const CORE = require("../agency/core");
const AUTO = require("../agency/automation");
const { loadData } = require("../agency/data");

function ws(mode, auto = true) {
  const D = loadData(path.join(__dirname, ".."));
  D.tickets_csv = D.tickets_csv.split("\n").filter(l => !l || l < "2026-11-28" || l.startsWith("date")).join("\n");
  D.bookings.forEach(b => { b.contract_status = b.contract_signed ? "signed" : "sent"; b.email = b.act.toLowerCase().replace(/\s+/g, ".") + "@example.com"; });
  return { mode, customer: { name: "Aaron Sebastian", email: "aaron@example.com" }, event: D, sponsors: [], approvals: [],
    automation: { contracts: { auto, everyDays: 5, maxReminders: 2 }, sponsors: { auto: true, everyDays: 7, minScore: 7 } } };
}

const mails = r => r.actions.filter(a => a.kind !== "report");
test("contract reminders every 5 days, then escalation after 2", () => {
  const w = ws("full"), mira = () => w.event.bookings.find(b => b.act === "Mira Vale");
  assert.strictEqual(mails(AUTO.run(w, "2026-11-14")).length, 0);                  // 4 days after sending: nothing yet
  let r = AUTO.run(w, "2026-11-15");
  assert.deepStrictEqual(mails(r).map(a => [a.kind, a.ref, !!a.approval]), [["reminder", "Mira Vale", false]]);
  assert.strictEqual(mails(AUTO.run(w, "2026-11-15")).length, 0);                  // never twice on the same day
  assert.strictEqual(mails(AUTO.run(w, "2026-11-19")).length, 0);
  r = AUTO.run(w, "2026-11-20"); assert.strictEqual(mails(r)[0].kind, "reminder"); assert.strictEqual(mira().reminders.length, 2);
  r = AUTO.run(w, "2026-11-25"); assert.strictEqual(mails(r)[0].kind, "escalation"); assert.strictEqual(mails(r)[0].to, "aaron@example.com");
  assert.match(mails(r)[0].body, /2 reminders/);
  assert.strictEqual(AUTO.run(w, "2026-11-30").actions.filter(a => a.kind === "escalation").length, 0);   // escalate once
});

test("modes decide what needs approval", () => {
  assert.strictEqual(AUTO.run(ws("manual"), "2026-11-15").actions[0].approval, true);
  assert.ok(!AUTO.run(ws("semi"), "2026-11-15").actions[0].approval);
  assert.strictEqual(AUTO.needsApproval("semi", "pitch"), true);
  assert.strictEqual(AUTO.needsApproval("full", "pitch"), false);
  assert.strictEqual(AUTO.needsApproval("manual", "escalation"), false);
});

test("automatic sending off: drafts only", () => {
  const r = AUTO.run(ws("full", false), "2026-11-15");
  assert.strictEqual(mails(r).length, 1); assert.strictEqual(mails(r)[0].draft, true);
});

test("daily report only in full mode, final report on the day", () => {
  const w = ws("full");
  assert.ok(AUTO.run(w, "2026-12-01").actions.some(a => a.report === "daily"));
  assert.ok(!AUTO.run(ws("semi"), "2026-12-01").actions.some(a => a.report === "daily"));
  const f = AUTO.run(w, "2026-12-19").actions.filter(a => a.report === "final"); assert.strictEqual(f.length, 1);
  assert.strictEqual(AUTO.run(w, "2026-12-19").actions.filter(a => a.report === "final").length, 0);
  const R = CORE.computeAll(w.event, "2026-12-19"), rep = AUTO.finalReport(w, R, "2026-12-19");
  assert.match(rep.body, /TICKETS SOLD: 453 of 600/); assert.match(rep.body, /(PROFIT|LOSS): €/);
});

test("sponsor pitch waits for approval in semi mode, follow-up later", () => {
  const w = ws("semi"); w.sponsors = [{ company: "Saule Cinema Club", contact: "Matiss", email: "m@example.com", stage: "lead", score: 9 }];
  let r = AUTO.run(w, "2026-11-28"); const p = r.actions.find(a => a.kind === "pitch"); assert.ok(p.approval);
  w.sponsors[0].stage = "contacted"; w.sponsors[0].lastContact = "2026-11-28";
  r = AUTO.run(w, "2026-12-05"); assert.ok(r.actions.some(a => a.kind === "followup"));
});

test("attention list puts escalations first", () => {
  const w = ws("full"); ["2026-11-15", "2026-11-20", "2026-11-25"].forEach(d => AUTO.run(w, d));
  const items = AUTO.attention(w, CORE.computeAll(w.event, "2026-11-28"), "2026-11-28");
  assert.strictEqual(items[0].level, "urgent"); assert.match(items[0].title, /Mira Vale/);
});
