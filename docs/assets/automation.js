// The agency's automation rules, shared by the website (portal) and the Google Apps Script backend.
// Pure functions: they look at a workspace and the current date, and return what should happen.
// The caller does the sending (Gmail through Apps Script, or a simulated outbox in the browser).
var AUTO = (function () {
  var DAY = 864e5;
  function d(iso) { return Date.parse(String(iso).slice(0, 10) + "T12:00:00Z"); }
  function days(a, b) { return Math.round((d(b) - d(a)) / DAY); }
  function addDays(iso, n) { return new Date(d(iso) + n * DAY).toISOString().slice(0, 10); }
  function eur(n) { return "€" + Math.round(n).toLocaleString("en-US"); }
  function niceDate(iso) { return new Date(d(iso)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); }

  var MODES = {
    manual: { label: "Manual", short: "AI prepares, you approve everything",
      desc: "The agents draft every message, post and plan. Nothing is sent or changed until you approve it." },
    semi: { label: "Semi-automated", short: "Routine work runs, key decisions wait for you",
      desc: "Reminders and follow-ups go out on schedule. First contact with sponsors, escalations and anything involving money wait for your approval." },
    full: { label: "Fully automated", short: "The agency runs it and reports to you daily",
      desc: "The agents send, chase, collect and decide on their own. Every evening you get a report of everything they did." },
  };

  // Decide whether an outgoing message may go straight out, or needs the producer's approval.
  // kind: "reminder" | "followup" | "pitch" | "escalation" | "report"
  function needsApproval(mode, kind) {
    if (kind === "escalation" || kind === "report") return false;          // these go to the producer themselves
    if (mode === "full") return false;
    if (mode === "semi") return kind === "pitch";
    return true;                                                          // manual: everything waits
  }

  function contractReminder(ws, c, n) {
    var E = ws.event.event;
    var first = (c.contact_name || c.act).split(" ")[0];
    var subject = n === 1 ? "Your contract for " + E.name : "Reminder: your contract for " + E.name + " (" + niceDate(E.date).replace(/^\w+, /, "") + ")";
    var body = "Hi " + first + ",\n\n" +
      (n === 1
        ? "I hope you're well. A quick reminder that we're still waiting for the signed contract for " + c.act + " at " + E.name + " on " + niceDate(E.date) + ", " + E.venue + ".\n\n"
        : "Following up on my earlier note: the contract for " + c.act + " at " + E.name + " is still unsigned, and we're now " + Math.max(0, days(ws._today, E.date)) + " days from the night.\n\n") +
      (c.rider_received ? "" : "If you can, please send the technical rider at the same time so the sound team can plan.\n\n") +
      "If anything in the contract needs changing, just reply and we'll sort it out.\n\nBest regards,\n" + (ws.customer.name || "The production team") + "\n" + E.name;
    return { subject: subject, body: body };
  }
  function sponsorFollowup(ws, s, n) {
    var E = ws.event.event;
    return { subject: (n === 0 ? "" : "Following up: ") + E.name + " x " + s.company,
      body: "Hi " + (s.contact || "there").split(" ")[0] + ",\n\n" +
        (n === 0 ? (s.pitch || ("I'm producing " + E.name + " at " + E.venue + " on " + niceDate(E.date) + ". I think our guests are a great match for " + s.company + " and I'd love to suggest a simple partnership.")) + "\n\n"
          : "Just following up on my note about " + E.name + " on " + niceDate(E.date) + ". Happy to share audience numbers or jump on a short call.\n\n") +
        "Best regards,\n" + (ws.customer.name || "The production team") };
  }

  // Main rule set. Returns { actions, log, attention } and updates the workspace in place
  // (reminder dates, escalations, report dates) so the same rule never fires twice.
  function run(ws, today) {
    ws._today = today;
    var A = ws.automation || {}, mode = ws.mode || "semi", out = [], log = [];
    var E = ws.event.event;
    function queue(kind, to, mail, ref) {
      var item = { kind: kind, to: to, subject: mail.subject, body: mail.body, ref: ref, date: today };
      if (needsApproval(mode, kind)) { item.approval = true; }
      out.push(item);
    }
    // 1. Contracts: remind every N days, escalate after N reminders
    var C = A.contracts || {};
    var every = C.everyDays || 5, maxR = C.maxReminders || 2;
    (ws.event.bookings || []).forEach(function (b) {
      if (b.contract_status === "signed" || b.contract_signed) return;
      b.reminders = b.reminders || [];
      if (!b.contract_sent) return;                                          // not sent yet: nothing to chase
      var last = b.reminders.length ? b.reminders[b.reminders.length - 1] : b.contract_sent;
      if (days(last, today) < every) return;
      if (b.reminders.length >= maxR) {
        if (!b.escalated) {
          b.escalated = today;
          queue("escalation", ws.customer.email, { subject: "Urgent: " + b.act + " still hasn't signed (" + E.name + ")",
            body: "Hi " + (ws.customer.name || "").split(" ")[0] + ",\n\n" + b.act + " has not signed the contract for " + E.name + ". The agency sent " + b.reminders.length + " reminders (" + b.reminders.join(", ") + ") with no reply.\n\nThis now needs you personally: a phone call usually works best" + (b.phone ? " (" + b.phone + ")" : "") + ". If they drop out, you'll need a replacement act soon; the event is in " + days(today, E.date) + " days.\n\nYour Event Producer" }, b.act);
          log.push({ agent: "Artist Liaison", level: "urgent", text: b.act + ": no signature after " + b.reminders.length + " reminders. Escalated to you." });
        }
        return;
      }
      if (C.auto === false) {                                                // AI may only draft
        if (!b.draft_for || b.draft_for !== last) {
          b.draft_for = last;
          out.push({ kind: "reminder", to: b.email, draft: true, ref: b.act, date: today, subject: contractReminder(ws, b, b.reminders.length + 1).subject, body: contractReminder(ws, b, b.reminders.length + 1).body });
          log.push({ agent: "Artist Liaison", level: "info", text: "Drafted reminder " + (b.reminders.length + 1) + " for " + b.act + ". Automatic sending is off, so it's waiting in your drafts." });
        }
        return;
      }
      if (!b.email) { log.push({ agent: "Artist Liaison", level: "warn", text: b.act + ": reminder due but no email address. Add one under Contracts." }); return; }
      var mail = contractReminder(ws, b, b.reminders.length + 1);
      b.reminders.push(today);
      queue("reminder", b.email, mail, b.act);
      log.push({ agent: "Artist Liaison", level: "info", text: (needsApproval(mode, "reminder") ? "Prepared" : "Sent") + " contract reminder " + b.reminders.length + " to " + b.act + "." });
    });
    // 2. Sponsors: first pitch (needs approval unless fully automated), then follow-ups
    var S = A.sponsors || {};
    if (S.auto) (ws.sponsors || []).forEach(function (s) {
      if (!s.email || s.stage === "confirmed" || s.stage === "declined") return;
      s.followups = s.followups || [];
      if (s.stage === "lead" && (s.score || 0) >= (S.minScore || 7)) {
        if (s.pitch_queued) return;
        s.pitch_queued = today; queue("pitch", s.email, sponsorFollowup(ws, s, 0), s.company);
        if (!needsApproval(mode, "pitch")) { s.stage = "contacted"; s.lastContact = today; }
        log.push({ agent: "Sponsorship Lead", level: "info", text: (needsApproval(mode, "pitch") ? "Pitch to " + s.company + " is ready for your approval." : "Sent the pitch to " + s.company + ".") });
        return;
      }
      if (s.stage === "contacted" && s.lastContact && days(s.lastContact, today) >= (S.everyDays || 7) && s.followups.length < (S.maxFollowups || 2)) {
        s.followups.push(today); s.lastContact = today; queue("followup", s.email, sponsorFollowup(ws, s, s.followups.length), s.company);
        log.push({ agent: "Sponsorship Lead", level: "info", text: "Follow-up " + s.followups.length + " to " + s.company + "." });
      }
    });
    // 3. Daily report (fully automated mode), and the final report on the day of the event
    if (mode === "full" && A.dailyReport !== false && ws.lastDailyReport !== today && today < E.date) {
      ws.lastDailyReport = today;
      out.push({ kind: "report", report: "daily", to: ws.customer.email, date: today });
    }
    if (today >= E.date && !ws.finalReportSent && A.finalReport !== false) {
      ws.finalReportSent = today;
      out.push({ kind: "report", report: "final", to: ws.customer.email, date: today });
      log.push({ agent: "Event Producer", level: "info", text: "Event day: the final report with every sale, cost and the profit or loss was sent." });
    }
    delete ws._today;
    return { actions: out, log: log };
  }

  // Things the producer should look at first when they open the dashboard.
  function attention(ws, R, today) {
    var items = [], E = ws.event.event;
    (ws.event.bookings || []).forEach(function (b) {
      if (b.contract_status === "signed" || b.contract_signed) { if (!b.rider_received) items.push({ level: "info", area: "contracts", title: b.act + ": rider missing", text: "Contract is signed, but the technical rider hasn't arrived." }); return; }
      if (b.escalated) items.push({ level: "urgent", area: "contracts", title: b.act + " hasn't signed after " + (b.reminders || []).length + " reminders", text: "Call them personally" + (b.phone ? " on " + b.phone : "") + ". The event is in " + days(today, E.date) + " days." });
      else if (!b.email) items.push({ level: "warn", area: "contracts", title: "No email for " + b.act, text: "Add their contact so the agency can send the contract and reminders." });
      else if (!b.contract_sent) items.push({ level: "warn", area: "contracts", title: "Contract not sent to " + b.act, text: "Send it from Contracts & riders." });
    });
    (ws.approvals || []).filter(function (a) { return a.status === "pending"; }).forEach(function (a) {
      items.push({ level: "approve", area: "approvals", title: a.title, text: "Waiting for your approval.", id: a.id });
    });
    if (R) {
      if (R.S.gap > 0) items.push({ level: "warn", area: "safety", title: R.S.gap + " more guards needed", text: R.S.need + " needed for " + R.S.attendance + " guests, " + R.S.booked + " booked." });
      if (R.S.entry.wait > 30) items.push({ level: "warn", area: "safety", title: "Entry queue " + R.S.entry.wait + " min at peak", text: R.S.fix.lanes + " lanes bring it to " + R.S.fix.wait + " min." });
      if (!R.T.sellsOut && R.T.cap) items.push({ level: "warn", area: "box", title: "Not on track to sell out", text: "Forecast " + R.T.projected + " of " + R.T.cap + " at the current pace." });
      if (R.Bu.gapToBreakEven > 0 && !R.Bu.beOnTarget) items.push({ level: "warn", area: "budget", title: "Break-even is late", text: eur(R.Bu.gapToBreakEven) + " still needed." });
      var overlaps = R.B.issues.filter(function (i) { return /overlap|cut-off/.test(i.what); });
      if (overlaps.length) items.push({ level: "warn", area: "venue", title: "Running order breaks the rules", text: overlaps[0].act + ": " + overlaps[0].what });
    }
    (ws.checklist || []).forEach(function (t) { if (!t.done && t.due && t.due < today) items.push({ level: "warn", area: "venue", title: "Overdue: " + t.task, text: "Was due " + t.due + (t.owner ? " · " + t.owner : "") }); });
    var order = { urgent: 0, approve: 1, warn: 2, info: 3 };
    return items.sort(function (a, b) { return order[a.level] - order[b.level]; });
  }

  // Report emails (plain text, so they reach the inbox reliably).
  function dailyReport(ws, R, today, logSince) {
    var E = ws.event.event, T = R.T;
    var lines = ["Good evening " + (ws.customer.name || "").split(" ")[0] + ",", "", "Here is everything the agency did for " + E.name + " today (" + today + ").", "",
      "TICKETS: " + T.sold + " of " + T.cap + " sold, " + eur(T.revenue) + " so far. Sell-out forecast: " + (T.selloutDate || "not before the night") + ".",
      "MONEY: costs " + eur(R.Bu.totalFix) + ", break-even " + (R.Bu.gapToBreakEven <= 0 ? "reached" : "forecast " + R.Bu.beDate) + ".", "", "WHAT THE AGENTS DID"];
    (logSince.length ? logSince : [{ agent: "Event Producer", text: "Checked everything; nothing needed action today." }]).forEach(function (l) { lines.push("- " + l.agent + ": " + l.text); });
    var att = attention(ws, R, today).slice(0, 6);
    if (att.length) { lines.push("", "NEEDS YOU"); att.forEach(function (a) { lines.push("- " + a.title + ". " + a.text); }); }
    lines.push("", "You're in fully automated mode. Switch modes any time in Settings.", "", "Your Event Producer");
    return { subject: E.name + " · daily report · " + today, body: lines.join("\n") };
  }
  function finalReport(ws, R, today) {
    var E = ws.event.event, T = R.T, Bu = R.Bu;
    var costs = Bu.costsFix.map(function (c) { return "  " + c[0] + ": " + eur(c[1]); });
    var tiers = Object.keys(T.byTier).map(function (k) { return "  " + k + ": " + T.byTier[k].sold + " tickets, " + eur(T.byTier[k].revenue); });
    var income = T.revenue + Bu.sponsor, profit = income - Bu.totalFix;
    var lines = ["Good morning " + (ws.customer.name || "").split(" ")[0] + ",", "", "Today is the night: " + E.name + " at " + E.venue + ". Here is the full picture, also logged in your Google Sheet.", "",
      "TICKETS SOLD: " + T.sold + " of " + T.cap + " (" + Math.round(T.pct * 100) + "%)"].concat(tiers).concat([
      "  Channels: " + T.channels.map(function (c) { return c.channel + " " + c.qty; }).join(", "), "",
      "INCOME", "  Tickets: " + eur(T.revenue), "  Sponsorship: " + eur(Bu.sponsor), "  Total: " + eur(income), "",
      "COSTS"]).concat(costs).concat(["  Total: " + eur(Bu.totalFix), "",
      (profit >= 0 ? "PROFIT: " : "LOSS: ") + eur(Math.abs(profit)) + (T.left ? " (with " + T.left + " places still unsold; door sales add to this)" : ""), "",
      "ON THE NIGHT", "  Doors " + E.doors + ", music ends " + ws.event.venue.music_end + ", venue closes " + E.curfew + ".",
      "  Guards: " + R.S.need + " needed, " + R.S.booked + " booked. Entry lanes: " + R.S.entry.lanes + ".",
      "  Contracts signed: " + R.B.signed + " of " + R.B.total + ".", "", "Have a wonderful night.", "", "Your Event Producer"]);
    return { subject: "Event day · " + E.name + " · final report", body: lines.join("\n") };
  }

  return { MODES: MODES, needsApproval: needsApproval, run: run, attention: attention, dailyReport: dailyReport, finalReport: finalReport,
    contractReminder: contractReminder, sponsorFollowup: sponsorFollowup, days: days, addDays: addDays };
})();
if (typeof module !== "undefined") module.exports = AUTO;
