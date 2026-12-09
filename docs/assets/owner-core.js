/* AARON · owner engine (extends window.A from app.js).
   - Private owner sign-in (owner.html). Default username/password admin123/admin123 until the
     owner changes it in Owner console → Security; only a salted PBKDF2 hash is ever stored.
   - Site settings the owner controls for everyone: venue additions, edits and removals, and the
     status of every event (active, paused, cancelled, deleted). Saved locally and, when the Google
     backend is connected and the owner passphrase is entered, pushed to the Sheet so every device
     picks them up.
   - Event lifecycle: pause sales, cancel (buyers told, tickets void, orders refunded), move to
     Trash (gone from the site at once, restorable for 30 days) and delete forever.
   - Audit log of everything the owner changes.
   - Reports: Excel financial workbook, to-do list and daily report, as a download or by email. */
(function () {
  "use strict";
  const A = window.A; if (!A) return;
  const DEFAULT = { user: "admin123", pass: "admin123" };
  const OWNER = "aaron-owner", SITE = "aaron-site", TRASH = "aaron-trash", AUDIT = "aaron-audit", PASS = "aaron-owner-pass";

  /* ---------- owner sign-in ---------- */
  A.ownerDefault = () => !A.store.get(OWNER, null);
  A.ownerUser = () => (A.store.get(OWNER, null) || {}).user || DEFAULT.user;
  A.ownerLogin = async (user, pass) => {
    if (A.loginLocked()) return null;
    const u = String(user || "").trim().toLowerCase(), o = A.store.get(OWNER, null);
    let ok = false;
    if (o) ok = u === o.user && await A.checkPass(pass, o.hash);
    else ok = u === DEFAULT.user && String(pass) === DEFAULT.pass;
    const G = "aaron-login-guard", g = A.store.get(G, { n: 0, until: 0 });
    if (ok) { A.store.set(G, { n: 0, until: 0 }); return { role: "admin", name: "Aaron (owner)", user: u }; }
    g.n++; if (g.n >= 5) g.until = Date.now() + Math.min(15 * 60e3, 30e3 * Math.pow(2, g.n - 5)); A.store.set(G, g);
    return null;
  };
  A.setOwner = async (user, pass) => { A.store.set(OWNER, { user: String(user).trim().toLowerCase(), hash: await A.hashPass(pass), at: new Date().toISOString() }); A.audit("Changed the owner username and password."); };
  A.ownerPass = { get() { try { return sessionStorage.getItem(PASS) || ""; } catch (e) { return ""; } }, set(v) { try { v ? sessionStorage.setItem(PASS, v) : sessionStorage.removeItem(PASS); } catch (e) {} } };
  A.isOwner = () => { const s = A.session.get(); return !!s && s.role === "admin"; };
  A.signOutEverywhere = () => { A.store.set("aaron-sessions", {}); A.session.clear(); };

  /* ---------- audit log ---------- */
  A.audit = text => { const l = A.store.get(AUDIT, []); l.unshift({ at: A.stamp(), text }); A.store.set(AUDIT, l.slice(0, 500)); };
  A.auditLog = () => A.store.get(AUDIT, []);

  /* ---------- site settings (venues + event status) ---------- */
  A.site = () => Object.assign({ venues: { added: [], removed: [], edits: {} }, events: {}, updatedAt: "" }, A.store.get(SITE, {}));
  A.saveSite = async (s, note) => {
    s.updatedAt = new Date().toISOString(); A.store.set(SITE, s);
    if (window.VENUES && VENUES.applyOverrides) VENUES.applyOverrides(s.venues);
    if (note) A.audit(note);
    return A.ownerCloud({ action: "ownerConfig", config: s });
  };
  A.eventStatus = id => (A.site().events[id] || {}).status || "active";
  // the owner's changes reach other devices through the Google backend, checked by the owner passphrase
  A.ownerCloud = async body => {
    if (!A.bridgeReady() || !A.ownerPass.get()) return { ok: false, skipped: true };
    const r = await A.bridge({ ...body, passphrase: A.ownerPass.get() });
    if (!r.ok && !r.skipped) A.toast("Saved here, not synced", r.error || "The backend didn't answer.", 6000);
    return r;
  };
  A.ownerSaveWs = async (ws, note) => {
    A.saveWs(ws, { sync: false }); if (note) { A.audit(note); A.log(ws, "Event Producer", "AARON (owner): " + note); A.saveWs(ws, { sync: false }); }
    return A.ownerCloud({ action: "ownerSaveWorkspace", workspace: ws });
  };
  // other devices: read the public part of the owner's settings (statuses and venues), no secrets in it
  A.pullSite = async () => {
    if (!A.bridgeReady()) return false;
    const r = await A.bridge({ action: "config" });
    if (r.ok && r.config && String(r.config.updatedAt || "") > String(A.site().updatedAt || "")) { A.store.set(SITE, r.config); if (window.VENUES && VENUES.applyOverrides) VENUES.applyOverrides(r.config.venues); return true; }
    return false;
  };

  /* ---------- event lifecycle ---------- */
  const custOf = ws => A.customers().find(c => c.wsId === ws.id || c.id === ws.customerId);
  const buyerMail = (ws, subject, body) => {
    const seen = new Set();
    return ws.orders.filter(o => o.buyer && o.buyer.email && !seen.has(o.buyer.email.toLowerCase()) && seen.add(o.buyer.email.toLowerCase()))
      .map(o => ({ kind: "buyer notice", to: o.buyer.email, subject, body: `Hi ${String(o.buyer.name || "").split(" ")[0] || "there"},\n\n${body}\n\nYour order: ${o.code}.\n\nAARON Event Agency, Riga` }));
  };
  A.setEventStatus = async (ws, status, { reason = "", notify = true, refund = false } = {}) => {
    const E = ws.event.event, s = A.site(), was = ws.status || "active";
    ws.status = status; ws.statusReason = reason; ws.statusAt = A.stamp();
    let notes = 0;
    if (status === "cancelled") {
      if (refund) ws.orders.filter(o => o.status === "paid").forEach(o => A.refundOrder(ws, o, { quiet: true }));
      if (notify) for (const m of buyerMail(ws, `Cancelled: ${E.name} on ${A.nice(E.date)}`, `We're sorry: ${E.name} on ${A.niceLong(E.date)} at ${E.venue} has been cancelled.${reason ? "\n\nReason: " + reason : ""}\n\n${refund ? "Your payment is being refunded in full to the way you paid." : "We'll be in touch about your refund."} Your tickets are no longer valid at the door.`)) { await A.deliver(ws, m); notes++; }
    }
    if (status === "active" && was === "cancelled" && notify) for (const m of buyerMail(ws, `Back on: ${E.name}`, `Good news: ${E.name} on ${A.niceLong(E.date)} is going ahead after all. If you still have your ticket, it's valid again.`)) { await A.deliver(ws, m); notes++; }
    s.events[ws.id] = { status, reason, at: ws.statusAt };
    await A.ownerSaveWs(ws, `${{ active: "Reopened", paused: "Paused ticket sales for", cancelled: "Cancelled" }[status] || status} ${E.name}${reason ? " (" + reason + ")" : ""}.${notes ? " " + notes + " buyers told." : ""}`);
    await A.saveSite(s);
    return notes;
  };
  A.refundOrder = (ws, o, { quiet = false } = {}) => {
    if (o.status !== "paid") return false;
    o.status = "refunded"; o.refundedAt = A.stamp();
    const day = A.isoToday();
    o.items.forEach(it => { ws.event.tickets_csv = ws.event.tickets_csv.replace(/\s*$/, "\n") + [day, "Ticket shop", it.tier, -it.qty].join(",") + "\n"; });
    if (!quiet) A.log(ws, "Box Office Analyst", `Order ${o.code} refunded (${A.eur(o.total)}). ${o.items.reduce((a, i) => a + i.qty, 0)} places back on sale.`);
    return true;
  };
  // Trash: the event disappears from the site and every dashboard at once, but the owner can bring it back for 30 days
  A.trash = () => { const t = A.store.get(TRASH, []), keep = t.filter(x => Date.now() - Date.parse(x.at) < 30 * 864e5); if (keep.length !== t.length) A.store.set(TRASH, keep); return keep; };
  A.trashEvent = async (ws, { notify = true, reason = "" } = {}) => {
    const E = ws.event.event, c = custOf(ws);
    if (notify && (ws.status || "active") !== "cancelled") for (const m of buyerMail(ws, `Cancelled: ${E.name}`, `We're sorry: ${E.name} on ${A.niceLong(E.date)} won't take place and has been removed.${reason ? "\n\nReason: " + reason : ""} Your tickets are no longer valid. You'll get your money back in full.`)) await A.deliver(ws, m);
    const t = A.trash(); t.unshift({ at: new Date().toISOString(), ws, customer: c || null }); A.store.set(TRASH, t);
    A.store.del(A.wsKey(ws.id));
    A.store.set("aaron-events", A.store.get("aaron-events", []).filter(e => e.id !== ws.id));
    A.store.set("aaron-venue-inbox", A.venueInbox().filter(x => x.wsId !== ws.id));
    if (c) A.saveCustomers(A.customers().map(x => x.id === c.id ? { ...x, wsId: "", removedEvent: E.name } : x));
    const s = A.site(); s.events[ws.id] = { status: "deleted", at: A.stamp() };
    A.audit(`Moved ${E.name} to Trash${reason ? " (" + reason + ")" : ""}.`);
    await A.ownerCloud({ action: "ownerDeleteWorkspace", id: ws.id });
    await A.saveSite(s);
  };
  A.restoreEvent = async at => {
    const t = A.trash(), i = t.findIndex(x => x.at === at); if (i < 0) return false;
    const { ws, customer } = t[i]; t.splice(i, 1); A.store.set(TRASH, t);
    if (customer) { const list = A.customers(); if (list.some(x => x.id === customer.id)) A.saveCustomers(list.map(x => x.id === customer.id ? { ...x, wsId: ws.id } : x)); else A.saveCustomers([...list, { ...customer, wsId: ws.id }]); }
    ws.status = "active"; const s = A.site(); delete s.events[ws.id];
    await A.ownerSaveWs(ws, `Restored ${ws.event.event.name} from Trash.`); await A.saveSite(s);
    return true;
  };
  A.purgeTrash = at => { const t = A.trash().filter(x => !at || x.at !== at); A.store.set(TRASH, at ? t : []); A.audit(at ? "Deleted one event forever." : "Emptied the Trash."); };
  A.deleteCustomer = async (c, { notify = true } = {}) => {
    const ws = c.wsId && A.getWs(c.wsId);
    if (ws) await A.trashEvent(ws, { notify, reason: "account closed" });
    A.saveCustomers(A.customers().filter(x => x.id !== c.id));
    const r = A.store.get("aaron-sessions", {}); for (const k in r) if (r[k].who && r[k].who.customerId === c.id) delete r[k]; A.store.set("aaron-sessions", r);
    A.audit(`Deleted the customer account ${c.name} (${c.email}).`);
  };

  /* ---------- reports ---------- */
  A.excelReport = ws => {
    const R = A.compute(ws); if (!R) { A.toast("No numbers yet", "Add ticket tiers first."); return; }
    const today = A.today(ws), bytes = REPORT.zip(REPORT.xlsxParts(REPORT.financial(ws, R, today)));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a"); a.href = url; a.download = REPORT.fileName(ws, today); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    A.log(ws, "Budget Controller", "Financial report downloaded as Excel."); A.saveWs(ws, { sync: false });
  };
  A.reportText = (ws, kind) => {
    const R = A.compute(ws), today = A.today(ws); if (!R) return null;
    if (kind === "financial") return REPORT.financialEmail(ws, R, today);
    if (kind === "todo") return REPORT.todoEmail(ws, R, today);
    const since = ws.activity.filter(a => a.day === today).map(a => ({ agent: a.agent, text: a.text }));
    return AUTO.dailyReport(ws, R, today, since);
  };
  // kind: financial (Excel attached) · daily · todo. Goes only to the organiser's registered email.
  A.emailReport = async (ws, kind, { asOwner = false } = {}) => {
    const rep = A.reportText(ws, kind); if (!rep) return { ok: false, error: "No numbers yet." };
    let r;
    if (asOwner) r = await A.ownerCloud({ action: "ownerReport", id: ws.id, kind, workspace: ws });
    else if (A.bridgeReady() && ws.cloud) r = await A.bridge({ action: "report", id: ws.id, kind, wsKey: A.cloudKey(ws), workspace: ws });
    else r = { ok: false, skipped: true };
    const status = r.ok ? "sent" : "simulated";
    ws.outbox.unshift({ id: A.uid("m"), at: A.stamp(), kind: kind + " report", to: ws.customer.email, subject: rep.subject, body: rep.body + (kind === "financial" ? "\n\n[Attached: " + REPORT.fileName(ws, A.today(ws)) + "]" : ""), status, note: r.ok ? (r.demoRouted ? "Demo mode: delivered to the agency inbox." : "") : (r.skipped ? "Google isn't connected for this event, so it was simulated. Use Download for the Excel file." : r.error) });
    A.log(ws, "Event Producer", `${{ financial: "Financial report (Excel)", daily: "Daily report", todo: "To-do list" }[kind]} ${status === "sent" ? "emailed to " + ws.customer.email : "prepared (simulated: Google not connected)"}.`);
    A.saveWs(ws, { sync: false });
    return { ok: r.ok, simulated: !r.ok, error: r.ok || r.skipped ? "" : r.error };
  };

  /* ---------- clean-up that runs everywhere ---------- */
  A.trash();
})();
