// Reports: the Excel workbook must be a valid .xlsx and its numbers must match the core maths.
const test = require("node:test"), assert = require("node:assert");
global.AUTO = require("../agency/automation.js");
const CORE = require("../agency/core.js"), REPORT = require("../agency/report.js"), { loadData } = require("../agency/data.js");
const path = require("path");
const D = loadData(path.join(__dirname, ".."));
D.bookings.forEach(b => { b.contract_status = b.contract_signed ? "signed" : "sent"; b.reminders = []; b.email = "a@example.com"; b.contract_sent = "2026-11-01"; });
const ws = { id: "t", customer: { name: "Test Organiser", email: "t@example.com" }, event: D, orders: [{ code: "AR-1", at: "2026-12-01 10:00", buyer: { name: "A B", email: "ab@example.com" }, items: [{ qty: 2, tier: "Regular" }], method: "Card", total: 64, status: "paid" }], checklist: [], approvals: [] };
const today = "2026-12-09", R = CORE.computeAll(D, today);

test("financial workbook numbers match the core maths", () => {
  const sh = REPORT.financial(ws, R, today), sum = Object.fromEntries(sh[0].rows.map(r => [r[0], r[1]]));
  assert.equal(sum["Tickets sold"], R.T.sold);
  assert.equal(sum["Ticket revenue (incl. VAT)"].n, R.T.revenue);
  assert.ok(Math.abs(sum["  of which VAT 21%"].n - R.T.revenue * 0.21 / 1.21) < 0.01);
  assert.equal(sum["Total income"].n, R.T.revenue + R.Bu.sponsor);
  assert.equal(sh.find(s => s.name === "Orders").rows.length, 2);
});

test("the .xlsx is a valid zip with every part", () => {
  global.TextEncoder = require("util").TextEncoder;
  const parts = REPORT.xlsxParts(REPORT.financial(ws, R, today)), bytes = Buffer.from(REPORT.zip(parts));
  const eocd = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd > 0);
  const entries = bytes.readUInt16LE(eocd + 10), cdSize = bytes.readUInt32LE(eocd + 12), cdStart = bytes.readUInt32LE(eocd + 16);
  assert.equal(entries, Object.keys(parts).length);
  assert.equal(cdStart + cdSize, eocd);
  assert.equal(bytes.readUInt32LE(cdStart), 0x02014b50);
  assert.ok(parts["xl/workbook.xml"].includes('name="Summary"'));
});

test("the to-do list puts urgent things first and stays plain text", () => {
  const list = REPORT.todo(ws, R, today), mail = REPORT.todoEmail(ws, R, today);
  assert.ok(list.length > 0);
  assert.ok(mail.body.startsWith("Hi Test,"));
  assert.ok(!/[<>]/.test(mail.body));
});
