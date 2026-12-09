// AARON reports: the financial report (as an Excel workbook), the to-do list and the report emails.
// Shared by the website (download / email from the dashboard) and the Google Apps Script backend
// (scheduled and on-request emails with the .xlsx attached). Plain ES5 so it runs in both.
// Code does every number; nothing here is written by AI.
var REPORT = (function () {
  var VAT = 0.21;
  function eur(n) { return "€" + (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function day(iso) { return Date.parse(String(iso).slice(0, 10) + "T12:00:00Z"); }
  function days(a, b) { return Math.round((day(b) - day(a)) / 864e5); }
  function first(s) { return String(s || "").split(" ")[0] || "there"; }

  /* ---------- the numbers, as tables ---------- */
  function financial(ws, R, today) {
    var E = ws.event.event, T = R.T, Bu = R.Bu, B = R.B, orders = ws.orders || [];
    var income = T.revenue + Bu.sponsor, profit = income - Bu.totalFix, vatIn = T.revenue * VAT / (1 + VAT);
    var refunded = orders.filter(function (o) { return o.status === "refunded"; }).reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var summary = [["Item", "Value"],
      ["Event", E.name], ["Date", E.date], ["Venue", [E.venue, E.city].filter(Boolean).join(", ")], ["Organiser", (ws.customer && ws.customer.name) || ""],
      ["Status", ws.status === "cancelled" ? "Cancelled" : "Active"], ["Report made", today], ["", ""],
      ["Tickets sold", T.sold], ["Capacity", T.cap], ["Sold (%)", Math.round(T.pct * 1000) / 10], ["Tickets left", T.left],
      ["Ticket revenue (incl. VAT)", { n: T.revenue }], ["  of which VAT 21%", { n: vatIn }], ["Ticket revenue excl. VAT", { n: T.revenue - vatIn }],
      ["Sponsorship", { n: Bu.sponsor }], ["Total income", { n: income }], ["Total costs (planned)", { n: Bu.totalFix }],
      [profit >= 0 ? "Profit" : "Loss", { n: Math.abs(profit) }], ["Refunds given", { n: refunded }],
      ["Break-even", Bu.gapToBreakEven <= 0 ? "Reached" : "Forecast " + (Bu.beDate || "not before the night")], ["Still needed to break even", { n: Math.max(0, Bu.gapToBreakEven) }],
      ["Sell-out forecast", T.selloutDate || "Not before the night"], ["Days to the event", Math.max(0, days(today, E.date))],
      ["Artist fees", { n: B.fees }], ["Deposits paid to artists", { n: B.deposits }], ["Still owed to artists", { n: B.outstanding }]];
    var tiers = [["Tier", "Price", "Sold", "Limit", "Revenue"]];
    Object.keys(E.tiers || {}).forEach(function (k) { var t = E.tiers[k], s = T.byTier[k] || { sold: 0, revenue: 0 }; tiers.push([k, { n: t.price }, s.sold, t.limit || "", { n: s.revenue }]); });
    tiers.push(["Total", "", T.sold, T.cap, { n: T.revenue }]);
    var channels = [["Where people bought", "Tickets", "Share (%)"]].concat(T.channels.map(function (c) { return [c.channel, c.qty, Math.round(c.share * 1000) / 10]; }));
    var ord = [["Order", "Date", "Buyer", "Email", "Tickets", "Payment", "Total", "Status"]].concat(orders.map(function (o) {
      return [o.code, String(o.at || "").slice(0, 16), (o.buyer && o.buyer.name) || "", (o.buyer && o.buyer.email) || "", (o.items || []).map(function (i) { return i.qty + " x " + i.tier; }).join(", "), o.method || "", { n: o.total || 0 }, o.status || ""];
    }));
    var costs = [["Cost", "EUR"]].concat(Bu.costsFix.map(function (c) { return [c[0], { n: c[1] }]; })); costs.push(["Total", { n: Bu.totalFix }]);
    var inc = [["Income", "EUR"], ["Tickets sold so far", { n: T.revenue }], ["Confirmed sponsors", { n: Bu.sponsor }], ["Total so far", { n: income }], ["", ""],
      ["If every ticket sells", { n: Bu.fullRevenue + Bu.sponsor }], ["At the current pace", { n: Bu.projRevenue + Bu.sponsor }]];
    var artists = [["Act", "Contract", "Reminders", "Rider", "Fee", "Deposit paid", "Owed"]].concat((ws.event.bookings || []).map(function (b) {
      return [b.act, b.contract_status || (b.contract_signed ? "signed" : "not sent"), (b.reminders || []).length, b.rider_received ? "Received" : "Missing", { n: b.fee_eur || 0 }, { n: b.deposit_paid_eur || 0 }, { n: (b.fee_eur || 0) - (b.deposit_paid_eur || 0) }];
    }));
    return [{ name: "Summary", rows: summary, widths: [32, 34] }, { name: "Ticket tiers", rows: tiers, widths: [18, 12, 10, 10, 14] },
      { name: "Sales channels", rows: channels, widths: [26, 12, 12] }, { name: "Orders", rows: ord, widths: [16, 18, 22, 28, 26, 16, 12, 12] },
      { name: "Costs", rows: costs, widths: [36, 14] }, { name: "Income", rows: inc, widths: [30, 14] }, { name: "Artists", rows: artists, widths: [20, 12, 11, 11, 12, 13, 12] }];
  }

  /* ---------- what's coming up ---------- */
  function todo(ws, R, today) {
    var E = ws.event.event, out = [];
    AUTO.attention(ws, R, today).forEach(function (a) { out.push({ when: a.level === "urgent" ? "Today" : "This week", what: a.title, why: a.text, level: a.level }); });
    (ws.checklist || []).filter(function (t) { return !t.done && t.due && t.due >= today && days(today, t.due) <= 21; })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; })
      .forEach(function (t) { out.push({ when: t.due, what: t.task, why: t.owner ? "Owner: " + t.owner : "From your checklist", level: "plan" }); });
    var d = days(today, E.date);
    if (d >= 0 && d <= 7) out.push({ when: E.date, what: "Event day: doors at " + E.doors, why: "Final report arrives that morning.", level: "plan" });
    return out;
  }

  /* ---------- emails ---------- */
  function financialEmail(ws, R, today) {
    var E = ws.event.event, T = R.T, Bu = R.Bu, income = T.revenue + Bu.sponsor, profit = income - Bu.totalFix;
    return { subject: E.name + " · financial report · " + today, body: ["Hi " + first(ws.customer && ws.customer.name) + ",", "",
      "Here is the financial report for " + E.name + " as of " + today + ". The full workbook is attached as an Excel file (summary, ticket tiers, sales channels, every order, costs, income and artists).", "",
      "Tickets: " + T.sold + " of " + T.cap + " sold, " + eur(T.revenue) + " (incl. 21% VAT).",
      "Income so far: " + eur(income) + " · costs planned: " + eur(Bu.totalFix) + ".",
      (profit >= 0 ? "Profit so far: " : "Still to cover: ") + eur(Math.abs(profit)) + ".",
      "Break-even: " + (Bu.gapToBreakEven <= 0 ? "reached." : "forecast " + (Bu.beDate || "not before the night") + "."), "",
      "Need it again? Press \"Email me the Excel report\" in your dashboard, or reply to any AARON email with the word REPORT.", "", "Your Event Producer"].join("\n") };
  }
  function todoEmail(ws, R, today) {
    var E = ws.event.event, list = todo(ws, R, today);
    var lines = ["Hi " + first(ws.customer && ws.customer.name) + ",", "", "Here's what's coming up for " + E.name + " (" + Math.max(0, days(today, E.date)) + " days to go).", ""];
    if (!list.length) lines.push("Nothing needs you right now. The agents are on it.");
    list.forEach(function (t) { lines.push("- [" + t.when + "] " + t.what + (t.why ? ". " + t.why : "")); });
    lines.push("", "Everything is also on the home page of your dashboard, under \"Needs your attention\".", "", "Your Event Producer");
    return { subject: E.name + " · your to-do list · " + today, body: lines.join("\n") };
  }

  /* ---------- Excel (.xlsx) parts: Office Open XML, numbers kept as real numbers ---------- */
  function x(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ""); }
  function col(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function sheetXml(sh) {
    var rows = sh.rows.map(function (r, ri) {
      return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
        var ref = col(ci) + (ri + 1), head = ri === 0 ? ' s="1"' : "";
        if (v && typeof v === "object" && "n" in v) return '<c r="' + ref + '" s="' + (ri === 0 ? 1 : 2) + '"><v>' + (Math.round(Number(v.n) * 100) / 100) + "</v></c>";
        if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '"' + head + "><v>" + v + "</v></c>";
        return '<c r="' + ref + '" t="inlineStr"' + head + "><is><t xml:space=\"preserve\">" + x(v) + "</t></is></c>";
      }).join("") + "</row>";
    }).join("");
    var cols = (sh.widths || []).map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      (cols ? "<cols>" + cols + "</cols>" : "") + "<sheetData>" + rows + "</sheetData></worksheet>";
  }
  function xlsxParts(sheets) {
    var p = {};
    p["[Content_Types].xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>";
    p["_rels/.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    p["xl/workbook.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + x(String(s.name).replace(/[\\\/?*\[\]:]/g, " ").slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>";
    p["xl/_rels/workbook.xml.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    p["xl/styles.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;€&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF15151F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    sheets.forEach(function (s, i) { p["xl/worksheets/sheet" + (i + 1) + ".xml"] = sheetXml(s); });
    return p;
  }
  function fileName(ws, today) { return (String(ws.event.event.name || "event").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "event") + "-financial-report-" + today + ".xlsx"; }

  /* ---------- a small ZIP writer (stored, no compression) for the browser ---------- */
  var CRC = null;
  function crc32(bytes) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var i = 0; i < bytes.length; i++) crc = CRC[(crc ^ bytes[i]) & 255] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(parts) {
    var enc = new TextEncoder(), files = [], size = 0;
    Object.keys(parts).forEach(function (name) { var nb = enc.encode(name), data = enc.encode(parts[name]); files.push({ nb: nb, data: data, crc: crc32(data), off: size }); size += 30 + nb.length + data.length; });
    var cd = 0; files.forEach(function (f) { cd += 46 + f.nb.length; });
    var out = new Uint8Array(size + cd + 22), dv = new DataView(out.buffer), p = 0;
    function w16(v) { dv.setUint16(p, v, true); p += 2; } function w32(v) { dv.setUint32(p, v, true); p += 4; }
    files.forEach(function (f) { w32(0x04034b50); w16(20); w16(0x0800); w16(0); w16(0); w16(0x21); w32(f.crc); w32(f.data.length); w32(f.data.length); w16(f.nb.length); w16(0); out.set(f.nb, p); p += f.nb.length; out.set(f.data, p); p += f.data.length; });
    var cdStart = p;
    files.forEach(function (f) { w32(0x02014b50); w16(20); w16(20); w16(0x0800); w16(0); w16(0); w16(0x21); w32(f.crc); w32(f.data.length); w32(f.data.length); w16(f.nb.length); w16(0); w16(0); w16(0); w16(0); w32(0); w32(f.off); out.set(f.nb, p); p += f.nb.length; });
    var cdSize = p - cdStart; w32(0x06054b50); w16(0); w16(0); w16(files.length); w16(files.length); w32(cdSize); w32(cdStart); w16(0);
    return out;
  }

  return { financial: financial, todo: todo, financialEmail: financialEmail, todoEmail: todoEmail, xlsxParts: xlsxParts, zip: zip, fileName: fileName, crc32: crc32 };
})();
if (typeof module !== "undefined") module.exports = REPORT;
