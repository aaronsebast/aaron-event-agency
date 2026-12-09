/* AARON · owner console (app.html#/a/…), the organiser's Reports page (#/c/reports) and "Find anything" (Ctrl+K).
   The owner can change anything: events (edit, pause, cancel, delete), customers (add, edit, pause,
   reset password, delete), orders (refund, resend), venues (add, edit, hide), reports for any event,
   Trash, the audit log and the owner login. Every change is saved at once, shown in every open tab,
   and pushed to Google for other devices when the backend and owner passphrase are set. */
(function () {
  "use strict";
  const { $, $$, esc, eur, eur2, nice } = A;
  const ATTR = s => esc(s).replace(/`/g, "&#96;");
  const NAV = [["", "◆", "Overview"], ["events", "★", "Events"], ["customers", "☺", "Customers"], ["orders", "€", "Orders"], ["venues", "⌂", "Venues"], ["reports", "▤", "Reports"],
    ["automation", "✉", "Messages"], ["trash", "♻", "Trash"], ["audit", "☰", "Audit log"], ["security", "◈", "Login & security"], ["integrations", "⚙", "Integrations"], ["how", "◇", "How it works"]];
  const rows = () => A.customers().map(c => ({ c, ws: c.wsId ? A.getWs(c.wsId) : null }));
  const events = () => rows().filter(x => x.ws);
  const statusBadge = st => ({ active: '<span class="badge ok"><i></i>Active</span>', paused: '<span class="badge warn"><i></i>Sales paused</span>', cancelled: '<span class="badge bad"><i></i>Cancelled</span>' }[st || "active"] || esc(st));
  const btn = (label, attrs, cls = "btn-soft") => `<button type="button" class="btn btn-xs ${cls}" ${attrs}>${label}</button>`;
  const field = (id, label, value = "", { type = "text", hint = "", full = false, attrs = "" } = {}) => `<div class="field${full ? " full" : ""}"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${ATTR(value)}" ${attrs}>${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
  const select = (id, label, opts, value, full) => `<div class="field${full ? " full" : ""}"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, l]) => `<option value="${ATTR(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
  const val = (v, id) => (v.querySelector("#" + id) || {}).value?.trim() ?? "";
  const num = (v, id) => Number(val(v, id).replace(",", ".")) || 0;
  const confirmBox = (title, html, label, cls, run) => A.modal(title, html, { actions: `<button class="btn btn-secondary" data-close>Keep it</button><button class="btn ${cls}" id="cfGo">${label}</button>`, onOpen: v => v.querySelector("#cfGo").addEventListener("click", async () => { const b = v.querySelector("#cfGo"); const ok = await run(v); if (ok !== false) { A.closeModal(); refresh(); } else b.disabled = false; }) });
  let lastPage = "", lastArg = "";
  const refresh = () => { if (P.rerender) P.rerender(); };

  function notices() {
    const out = [];
    if (A.ownerDefault()) out.push(`<div class="note-bar warn" style="margin-bottom:14px"><b>You're still using the default login (admin123).</b> It's public on GitHub, so anyone could sign in to this console in their own browser. <a href="#/a/security">Change it now</a>.</div>`);
    if (A.bridgeReady() && !A.ownerPass.get()) out.push(`<div class="note-bar" style="margin-bottom:14px">Changes apply in this browser straight away. To push them to every device, add your owner passphrase in <a href="#/a/security">Login &amp; security</a>.</div>`);
    return out.join("");
  }
  const shell = (active, title, intro, body) => P.adminShell(active, title, intro, notices() + body);

  /* ---------- pages ---------- */
  function overview() {
    const ev = events(), orders = ev.flatMap(x => x.ws.orders), paid = orders.filter(o => o.status === "paid");
    const gmv = paid.reduce((a, o) => a + o.total, 0), plans = rows().reduce((a, x) => a + (x.c.paid?.amount || 0), 0);
    const urgent = ev.reduce((a, x) => { const R = A.compute(x.ws); return a + (R ? AUTO.attention(x.ws, R, A.today(x.ws)).filter(i => i.level === "urgent").length : 0); }, 0);
    const audit = A.auditLog().slice(0, 8), st = s => ev.filter(x => (x.ws.status || "active") === s).length;
    shell("", "Owner <span class='it'>console</span>", "Everything in the agency, and full control over it. Changes show up on every open page at once.", `
      <div class="grid g4"><div class="kpi accent"><div class="k">Events</div><div class="v">${ev.length}</div><div class="n">${st("active")} active · ${st("paused")} paused · ${st("cancelled")} cancelled</div></div>
        <div class="kpi"><div class="k">Customers</div><div class="v">${rows().length}</div><div class="n">${rows().filter(x => x.c.suspended).length} paused accounts</div></div>
        <div class="kpi"><div class="k">Ticket sales</div><div class="v">${eur(gmv)}</div><div class="n">${paid.length} paid orders · plans ${eur(plans)}</div></div>
        <div class="kpi"><div class="k">Urgent</div><div class="v" style="color:${urgent ? "var(--bad)" : "var(--ok)"}">${urgent}</div><div class="n">escalations across all events</div></div></div>
      <div class="card" style="margin-top:20px"><div class="card-head"><h4>Quick actions</h4></div><div class="row" style="gap:8px">
        <a class="btn btn-primary btn-sm" href="#/a/customers/new">+ Add customer &amp; event</a><a class="btn btn-secondary btn-sm" href="#/a/venues/new">+ Add venue</a>
        <a class="btn btn-secondary btn-sm" href="#/a/events">Manage events</a><a class="btn btn-secondary btn-sm" href="#/a/reports">Reports</a><button class="btn btn-ghost btn-sm" type="button" data-find>Find anything <span class="kbd">Ctrl K</span></button></div></div>
      <div class="grid g-side" style="margin-top:20px"><div class="card"><div class="card-head"><h4>Events</h4><a class="btn btn-xs btn-ghost" href="#/a/events">All</a></div>${eventTable(ev.slice(0, 6), true)}</div>
        <div class="card"><div class="card-head"><h4>Your latest changes</h4><a class="btn btn-xs btn-ghost" href="#/a/audit">All</a></div>${audit.map(a => `<div class="list-item"><div class="ic">✎</div><div class="body"><b class="mono small">${esc(a.at)}</b><p>${esc(a.text)}</p></div></div>`).join("") || '<div class="empty">Nothing changed yet.</div>'}</div></div>`);
  }

  function eventTable(list, compact) {
    if (!list.length) return '<div class="empty">No events yet. <a href="#/a/customers/new">Add a customer and their event</a>.</div>';
    return `<div class="table-wrap"><table class="t"><thead><tr><th>Event</th><th>Organiser</th><th>Status</th><th class="num">Sold</th>${compact ? "" : '<th class="num">Revenue</th>'}<th></th></tr></thead><tbody>${list.map(({ c, ws }) => {
      const E = ws.event.event, R = A.compute(ws), st = ws.status || "active";
      return `<tr><td><b>${esc(E.name)}</b><span class="sub">${esc(nice(E.date))} · ${esc(E.venue)}</span></td><td>${esc(c.name)}<span class="sub">${esc(c.email)}</span></td><td>${statusBadge(st)}</td><td class="num">${R ? R.T.sold + "/" + R.T.cap : "—"}</td>${compact ? "" : `<td class="num">${R ? eur(R.T.revenue) : "—"}</td>`}
        <td style="white-space:nowrap"><a class="btn btn-xs btn-soft" href="#/a/view/${encodeURIComponent(c.id)}">Open</a> ${compact ? "" : `${btn("Edit", `data-ev-edit="${ATTR(ws.id)}"`)} ${st === "active" ? btn("Pause sales", `data-ev-pause="${ATTR(ws.id)}"`) : st === "paused" ? btn("Resume", `data-ev-resume="${ATTR(ws.id)}"`) : ""} ${st === "cancelled" ? btn("Reopen", `data-ev-resume="${ATTR(ws.id)}"`) : btn("Cancel", `data-ev-cancel="${ATTR(ws.id)}"`, "btn-soft danger-soft")} ${btn("Delete", `data-ev-del="${ATTR(ws.id)}"`, "btn-danger")}`}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }
  function eventsPage() {
    shell("events", "Events", "Edit any event, pause ticket sales, cancel it (buyers are told and refunded) or delete it. Deleted events go to Trash for 30 days.", `<div class="card">${eventTable(events())}</div>`);
    const find = id => events().find(x => x.ws.id === id);
    $$("[data-ev-edit]").forEach(b => b.addEventListener("click", () => editEvent(find(b.dataset.evEdit))));
    $$("[data-ev-pause]").forEach(b => b.addEventListener("click", async () => { const x = find(b.dataset.evPause); await A.setEventStatus(x.ws, "paused", { notify: false }); A.toast("Sales paused", "The shop shows the event, but nobody can buy."); refresh(); }));
    $$("[data-ev-resume]").forEach(b => b.addEventListener("click", async () => { const x = find(b.dataset.evResume), was = x.ws.status; const n = await A.setEventStatus(x.ws, "active", { notify: was === "cancelled" }); A.toast(was === "cancelled" ? "Event reopened" : "Sales resumed", n ? n + " buyers told." : ""); refresh(); }));
    $$("[data-ev-cancel]").forEach(b => b.addEventListener("click", () => cancelEvent(find(b.dataset.evCancel))));
    $$("[data-ev-del]").forEach(b => b.addEventListener("click", () => deleteEvent(find(b.dataset.evDel))));
  }
  function editEvent({ ws }) {
    const E = ws.event.event, R = A.compute(ws), tiers = Object.entries(E.tiers || {});
    const venues = VENUES.list.slice().sort((a, b) => a.name.localeCompare(b.name));
    A.modal("Edit " + E.name, `<div class="form-grid">
      ${field("eName", "Event name", E.name, { full: true })}${field("eTag", "Tagline", E.tagline || "", { full: true })}
      ${field("eDate", "Date", E.date, { type: "date" })}${field("eGenre", "Type of event", E.genre || "")}
      ${field("eDoors", "Doors", E.doors, { type: "time" })}${field("eCurfew", "Venue closes", E.curfew, { type: "time" })}
      ${select("eVenue", "Venue", [["", "Keep: " + E.venue], ...venues.map(v => [v.id, v.name + " · " + v.area])], "", true)}
      ${field("eCap", "Capacity", E.capacity, { type: "number", hint: R ? R.T.sold + " already sold, so it can't go lower than that." : "" })}
      ${select("ePlan", "Plan", Object.entries(A.PLANS).map(([k, p]) => [k, p.name]), ws.plan)}${select("eMode", "Automation mode", Object.entries(A.MODES).map(([k, m]) => [k, m.label]), ws.mode)}
      ${tiers.map(([k, t], i) => field("tp" + i, k + " price (€)", t.price, { type: "number" }) + field("tl" + i, k + " limit", t.limit ?? "", { type: "number", hint: t.limit == null ? "Empty = no limit" : "" })).join("")}
      </div><p class="msg bad" id="eMsg" role="alert"></p>`, { wide: true, actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="eSave">Save everywhere</button>', onOpen: v => v.querySelector("#eSave").addEventListener("click", async () => {
        const cap = num(v, "eCap"), date = val(v, "eDate"), name = val(v, "eName");
        if (!name) { v.querySelector("#eMsg").textContent = "The event needs a name."; return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { v.querySelector("#eMsg").textContent = "Pick a date."; return; }
        if (R && cap < R.T.sold) { v.querySelector("#eMsg").textContent = `Capacity can't be below the ${R.T.sold} tickets already sold.`; return; }
        const changed = [];
        const set = (o, k, nv, label) => { if (nv !== "" && nv != null && String(o[k]) !== String(nv)) { o[k] = nv; changed.push(label); } };
        set(E, "name", name, "name"); set(E, "tagline", val(v, "eTag"), "tagline"); set(E, "date", date, "date"); set(E, "genre", val(v, "eGenre"), "type");
        set(E, "doors", val(v, "eDoors"), "doors"); set(E, "curfew", val(v, "eCurfew"), "closing time"); set(E, "capacity", cap, "capacity"); if (ws.event.venue) ws.event.venue.capacity = E.capacity;
        const vid = val(v, "eVenue"); if (vid) { const vn = VENUES.byId(vid); if (vn) { E.venue = vn.name.replace(/ \(sample\)$/, ""); E.venueId = vn.id; E.address = vn.address; changed.push("venue"); } }
        tiers.forEach(([k, t], i) => { const p = num(v, "tp" + i), l = val(v, "tl" + i); if (p && p !== t.price) { t.price = p; changed.push(k + " price"); } const nl = l === "" ? null : Math.min(Number(l), E.capacity); if (String(nl) !== String(t.limit ?? null)) { t.limit = nl; changed.push(k + " limit"); } });
        if (val(v, "ePlan") !== ws.plan) { ws.plan = val(v, "ePlan"); changed.push("plan"); }
        if (val(v, "eMode") !== ws.mode) { ws.mode = val(v, "eMode"); changed.push("mode"); }
        if (!changed.length) { A.closeModal(); return; }
        await A.ownerSaveWs(ws, `Edited ${E.name}: ${changed.join(", ")}.`);
        A.closeModal(); A.toast("Saved everywhere", "The dashboard and ticket shop show the change now."); refresh();
      }) });
  }
  function cancelEvent({ ws }) {
    const E = ws.event.event, buyers = new Set(ws.orders.map(o => o.buyer && o.buyer.email).filter(Boolean)).size, paid = ws.orders.filter(o => o.status === "paid");
    confirmBox("Cancel " + E.name + "?", `<p>The ticket shop closes, every ticket stops working at the door, and the organiser sees it on their dashboard straight away.</p>
      <div class="field" style="margin-top:12px"><label for="cR">Reason (shown to buyers and the organiser)</label><input id="cR" placeholder="e.g. the venue is no longer available"></div>
      <div class="stack" style="margin-top:14px;gap:10px"><label class="switch"><input type="checkbox" id="cN" checked><span class="track"></span>Email the ${buyers} buyer${buyers === 1 ? "" : "s"} now</label>
      <label class="switch"><input type="checkbox" id="cF" checked><span class="track"></span>Refund all ${paid.length} paid orders (${eur2(paid.reduce((a, o) => a + o.total, 0))})</label></div>
      <p class="small muted" style="margin-top:12px">You can reopen it later. Nothing is deleted.</p>`, "Cancel the event", "btn-danger", async v => {
      const n = await A.setEventStatus(ws, "cancelled", { reason: val(v, "cR"), notify: v.querySelector("#cN").checked, refund: v.querySelector("#cF").checked });
      A.toast("Event cancelled", n ? n + " buyers told." : "Buyers weren't emailed.");
    });
  }
  function deleteEvent({ ws }) {
    const E = ws.event.event;
    confirmBox("Delete " + E.name + "?", `<p>The event disappears from the website, the ticket shop and the organiser's dashboard at once. Buyers' details go with it.</p>
      <div class="field" style="margin-top:12px"><label for="dR">Reason</label><input id="dR" placeholder="optional"></div>
      <label class="switch" style="margin-top:12px"><input type="checkbox" id="dN" ${ws.status === "cancelled" ? "" : "checked"}><span class="track"></span>Email buyers that it's off</label>
      <div class="note-bar warn" style="margin-top:14px">It stays in <b>Trash</b> for 30 days in case it was a mistake. After that, or if you empty the Trash, it's gone for good.</div>
      <div class="field" style="margin-top:12px"><label for="dC">Type DELETE to confirm</label><input id="dC" autocomplete="off"></div>`, "Delete event", "btn-danger", async v => {
      if (val(v, "dC") !== "DELETE") { v.querySelector("#dC").focus(); return false; }
      await A.trashEvent(ws, { notify: v.querySelector("#dN").checked, reason: val(v, "dR") }); A.toast("Event deleted", "Moved to Trash. Restore it there within 30 days.");
    });
  }

  function customersPage(arg) {
    const list = rows();
    shell("customers", "Customers", "Add customers, change their plan, pause an account, reset a password or remove someone completely.", `
      <div class="row" style="margin-bottom:14px"><button class="btn btn-primary btn-sm" id="cAdd">+ Add customer &amp; event</button></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Customer</th><th>Event</th><th>Plan</th><th>Account</th><th></th></tr></thead><tbody>${list.map(({ c, ws }) => `<tr>
        <td><b>${esc(c.name)}</b>${c.demo ? ' <span class="badge primary">Example</span>' : ""}<span class="sub">${esc(c.email)}${c.username ? " · " + esc(c.username) : ""}</span></td>
        <td>${ws ? esc(ws.event.event.name) + `<span class="sub">${esc(nice(ws.event.event.date))}</span>` : `<span class="muted">${c.removedEvent ? "Removed: " + esc(c.removedEvent) : "No event"}</span>`}</td>
        <td>${esc(A.PLANS[c.plan || ws?.plan]?.name || "—")}</td><td>${c.suspended ? '<span class="badge warn"><i></i>Paused</span>' : '<span class="badge ok"><i></i>Active</span>'}</td>
        <td style="white-space:nowrap">${ws ? `<a class="btn btn-xs btn-soft" href="#/a/view/${encodeURIComponent(c.id)}">Open</a> ` : ""}${btn("Edit", `data-c-edit="${ATTR(c.id)}"`)} ${btn("Password", `data-c-pass="${ATTR(c.id)}"`)} ${btn(c.suspended ? "Unpause" : "Pause", `data-c-susp="${ATTR(c.id)}"`)} ${btn("Delete", `data-c-del="${ATTR(c.id)}"`, "btn-danger")}</td></tr>`).join("") || '<tr><td colspan="5" class="empty">No customers yet.</td></tr>'}</tbody></table></div></div>`);
    const find = id => A.findCustomer(id);
    $("#cAdd").addEventListener("click", addCustomer);
    $$("[data-c-edit]").forEach(b => b.addEventListener("click", () => editCustomer(find(b.dataset.cEdit))));
    $$("[data-c-pass]").forEach(b => b.addEventListener("click", () => resetPass(find(b.dataset.cPass))));
    $$("[data-c-susp]").forEach(b => b.addEventListener("click", () => { const c = find(b.dataset.cSusp), on = !c.suspended; A.saveCustomers(A.customers().map(x => x.id === c.id ? { ...x, suspended: on } : x));
      if (on) { const r = A.store.get("aaron-sessions", {}); for (const k in r) if (r[k].who?.customerId === c.id) delete r[k]; A.store.set("aaron-sessions", r); }
      A.audit(`${on ? "Paused" : "Unpaused"} the account of ${c.name}.`); A.toast(on ? "Account paused" : "Account active again", on ? "They're signed out and can't sign in until you unpause." : ""); refresh(); }));
    $$("[data-c-del]").forEach(b => b.addEventListener("click", () => { const c = find(b.dataset.cDel);
      confirmBox("Delete " + c.name + "?", `<p>Their account is removed and their event goes to Trash (restorable for 30 days). They're signed out everywhere.</p><label class="switch" style="margin-top:12px"><input type="checkbox" id="xN" checked><span class="track"></span>Email the event's buyers that it's off</label><div class="field" style="margin-top:12px"><label for="xC">Type DELETE to confirm</label><input id="xC" autocomplete="off"></div>`, "Delete customer", "btn-danger", async v => {
        if (val(v, "xC") !== "DELETE") { v.querySelector("#xC").focus(); return false; }
        await A.deleteCustomer(c, { notify: v.querySelector("#xN").checked }); A.toast("Customer deleted");
      }); }));
    if (arg === "new") addCustomer();
  }
  function addCustomer() {
    const venues = VENUES.list.slice().sort((a, b) => a.name.localeCompare(b.name)), pw = A.rand(10);
    A.modal("Add a customer and their event", `<div class="form-grid">
      ${field("nName", "Full name")}${field("nEmail", "Email", "", { type: "email" })}
      ${field("nPass", "First password", pw, { hint: "Give it to them; they can change it in Settings." })}${select("nPlan", "Plan", Object.entries(A.PLANS).map(([k, p]) => [k, p.name + " · up to " + p.up.toLocaleString("en-US") + " guests"]), "studio")}
      ${field("nEvent", "Event name", "", { full: true })}${field("nDate", "Date", A.addDays(A.isoToday(), 45), { type: "date" })}${field("nCap", "Capacity", 300, { type: "number" })}
      ${select("nVenue", "Venue", [["", "Not decided yet"], ...venues.map(v => [v.id, v.name + " · " + v.area])], "", true)}
      ${select("nMode", "Automation mode", Object.entries(A.MODES).map(([k, m]) => [k, m.label]), "semi")}${field("nPrice", "Regular ticket price (€)", 25, { type: "number" })}
      </div><p class="msg bad" id="nMsg" role="alert"></p>`, { wide: true, actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="nGo">Create</button>', onOpen: v => v.querySelector("#nGo").addEventListener("click", async () => {
        const m = t => { v.querySelector("#nMsg").textContent = t; }, email = val(v, "nEmail").toLowerCase(), cap = num(v, "nCap"), plan = val(v, "nPlan");
        if (!val(v, "nName")) return m("Add their name."); if (!P.emailOk(email)) return m("That email doesn't look right.");
        if (A.customers().some(c => (c.email || "").toLowerCase() === email)) return m("There's already a customer with that email.");
        if (val(v, "nPass").length < 8) return m("Use at least 8 characters for the password."); if (!val(v, "nEvent")) return m("Name the event.");
        if (cap < 10) return m("Capacity should be at least 10."); if (cap > A.PLANS[plan].up) return m(`${A.PLANS[plan].name} covers up to ${A.PLANS[plan].up.toLocaleString("en-US")} guests. Pick a bigger plan.`);
        const vn = VENUES.byId(val(v, "nVenue")), price = num(v, "nPrice") || 25, id = A.uid("c");
        const cust = { id, username: "", name: val(v, "nName"), email, company: "", phone: "", plan, created: A.isoToday(), passHash: await A.hashPass(val(v, "nPass")), paid: { method: "Added by AARON", amount: 0, at: A.stamp() }, addedByOwner: true };
        const f = { plan, mode: val(v, "nMode"), name: val(v, "nEvent"), date: val(v, "nDate"), doors: "21:00", curfew: "03:00", musicEnd: "02:45", venue: vn ? vn.name.replace(/ \(sample\)$/, "") : "Venue to be confirmed", venueId: vn ? vn.id : "", address: vn ? vn.address : "", city: "Riga", capacity: cap, tagline: "", genre: "Live event",
          earlyPrice: Math.max(1, Math.round(price * 0.7)), earlyLimit: Math.round(cap * 0.2), regularPrice: price, vipPrice: Math.round(price * 2), vipLimit: Math.max(1, Math.round(cap * 0.05)), promo: 500, soldElsewhere: 0,
          acts: [], contacts: [], autoContracts: true, dailyReport: true, socials: {}, ages: "18–35", segments: [], languages: ["English", "Latvian"], areas: "Riga", interests: "", lanes: Math.max(1, Math.ceil(cap / 400)), guards: Math.ceil(cap / 100) + 1,
          venueHire: vn ? vn.rate.lo : 0, production: 0, sound: 0, staff: 0, insurance: 0, other: 0 };
        const ws = A.buildWorkspace(f, cust); cust.wsId = ws.id;
        A.saveCustomers([...A.customers(), cust]); await A.ownerSaveWs(ws, `Added the customer ${cust.name} with ${f.name} on ${f.date}.`);
        A.closeModal(); A.toast("Customer added", "They can sign in with " + email + " and the password you set."); location.hash = "#/a/customers";
      }) });
  }
  function editCustomer(c) {
    const ws = c.wsId && A.getWs(c.wsId);
    A.modal("Edit " + c.name, `<div class="form-grid">${field("uName", "Full name", c.name)}${field("uEmail", "Email", c.email, { type: "email" })}${field("uPhone", "Phone", c.phone || "")}${field("uCo", "Company", c.company || "")}
      ${select("uPlan", "Plan", Object.entries(A.PLANS).map(([k, p]) => [k, p.name]), c.plan || ws?.plan || "studio", true)}</div><p class="msg bad" id="uMsg" role="alert"></p>`,
      { actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="uGo">Save</button>', onOpen: v => v.querySelector("#uGo").addEventListener("click", async () => {
        const email = val(v, "uEmail").toLowerCase(); if (!P.emailOk(email)) { v.querySelector("#uMsg").textContent = "That email doesn't look right."; return; }
        if (A.customers().some(x => x.id !== c.id && (x.email || "").toLowerCase() === email)) { v.querySelector("#uMsg").textContent = "Another customer already uses that email."; return; }
        const up = { name: val(v, "uName") || c.name, email, phone: val(v, "uPhone"), company: val(v, "uCo"), plan: val(v, "uPlan") };
        A.saveCustomers(A.customers().map(x => x.id === c.id ? { ...x, ...up } : x));
        if (ws) { Object.assign(ws.customer, { name: up.name, email: up.email, phone: up.phone, company: up.company }); ws.plan = up.plan; await A.ownerSaveWs(ws, `Updated ${up.name}'s details.`); } else A.audit(`Updated ${up.name}'s details.`);
        A.closeModal(); A.toast("Saved"); refresh();
      }) });
  }
  function resetPass(c) {
    const pw = A.rand(10);
    A.modal("New password for " + c.name, `${field("pNew", "New password", pw, { hint: "At least 8 characters. Send it to them privately." })}<p class="msg bad" id="pMsg" role="alert"></p>`,
      { actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="pGo">Set password</button>', onOpen: v => v.querySelector("#pGo").addEventListener("click", async () => {
        const p = val(v, "pNew"); if (p.length < 8) { v.querySelector("#pMsg").textContent = "Use at least 8 characters."; return; }
        const h = await A.hashPass(p); A.saveCustomers(A.customers().map(x => x.id === c.id ? { ...x, passHash: h } : x));
        A.audit(`Reset the password of ${c.name}.`); A.closeModal(); A.copy(p, "Password set and copied"); refresh();
      }) });
  }

  function ordersPage() {
    const all = events().flatMap(({ ws }) => ws.orders.map(o => ({ o, ws }))).sort((a, b) => String(b.o.at).localeCompare(String(a.o.at)));
    shell("orders", "Orders", "Every ticket order from every shop. Refunding puts the places back on sale; payments are simulated in the prototype.", `
      <div class="row" style="margin-bottom:12px"><input id="oq" placeholder="Search name, email, order or event" style="max-width:360px"><span class="small muted" id="oc"></span></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Order</th><th>Event</th><th>Buyer</th><th>Tickets</th><th class="num">Total</th><th>Status</th><th></th></tr></thead><tbody id="ob"></tbody></table></div></div>`);
    const draw = () => { const q = ($("#oq").value || "").toLowerCase(), list = all.filter(({ o, ws }) => !q || [o.code, o.buyer?.name, o.buyer?.email, ws.event.event.name].join(" ").toLowerCase().includes(q));
      $("#oc").textContent = list.length + " orders";
      $("#ob").innerHTML = list.map(({ o, ws }) => `<tr><td><b class="mono">${esc(o.code)}</b><span class="sub">${esc(o.at)}</span></td><td>${esc(ws.event.event.name)}</td><td>${esc(o.buyer?.name)}<span class="sub">${esc(o.buyer?.email)}</span></td><td>${o.items.map(i => i.qty + " × " + esc(i.tier)).join("<br>")}</td><td class="num">${eur2(o.total)}</td>
        <td>${o.status === "paid" ? '<span class="badge ok"><i></i>Paid</span>' : '<span class="badge"><i></i>' + esc(o.status) + "</span>"}</td><td style="white-space:nowrap">${o.status === "paid" ? btn("Refund", `data-o-ref="${ATTR(ws.id)}|${ATTR(o.code)}"`) : ""} ${btn("Email buyer", `data-o-mail="${ATTR(ws.id)}|${ATTR(o.code)}"`)}</td></tr>`).join("") || '<tr><td colspan="7" class="empty">No orders.</td></tr>';
      $$("[data-o-ref]").forEach(b => b.addEventListener("click", () => { const [wid, code] = b.dataset.oRef.split("|"), ws = A.getWs(wid), o = ws.orders.find(x => x.code === code);
        confirmBox("Refund " + code + "?", `<p>${esc(o.buyer?.name)} gets ${eur2(o.total)} back and ${o.items.reduce((a, i) => a + i.qty, 0)} places go back on sale. Their tickets stop working.</p><label class="switch" style="margin-top:12px"><input type="checkbox" id="rN" checked><span class="track"></span>Email the buyer</label>`, "Refund", "btn-primary", async v => {
          A.refundOrder(ws, o); if (v.querySelector("#rN").checked) await A.deliver(ws, { kind: "refund", to: o.buyer.email, subject: `Refund for ${ws.event.event.name} (${o.code})`, body: `Hi ${String(o.buyer.name || "").split(" ")[0]},\n\nWe've refunded your order ${o.code}: ${eur2(o.total)} goes back the way you paid. Your tickets for ${ws.event.event.name} are no longer valid.\n\nAARON Event Agency, Riga` });
          await A.ownerSaveWs(ws, `Refunded order ${o.code} (${eur2(o.total)}) for ${ws.event.event.name}.`); A.toast("Refunded");
        }); }));
      $$("[data-o-mail]").forEach(b => b.addEventListener("click", () => { const [wid, code] = b.dataset.oMail.split("|"), ws = A.getWs(wid), o = ws.orders.find(x => x.code === code);
        A.modal("Email " + (o.buyer?.name || "the buyer"), `${field("mS", "Subject", "About your order " + o.code + ": " + ws.event.event.name, { full: true })}<div class="field" style="margin-top:10px"><label for="mB">Message</label><textarea id="mB" rows="7">Hi ${esc(String(o.buyer?.name || "").split(" ")[0])},

</textarea></div><p class="small muted">To ${esc(o.buyer?.email)}${A.bridgeReady() ? "" : " · simulated, Google isn't connected"}.</p>`,
          { actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="mGo">Send</button>', onOpen: v => v.querySelector("#mGo").addEventListener("click", async () => {
            await A.deliver(ws, { kind: "buyer", to: o.buyer.email, subject: val(v, "mS"), body: v.querySelector("#mB").value }); A.saveWs(ws, { sync: false }); A.audit(`Emailed the buyer of ${o.code}.`); A.closeModal(); A.toast(A.bridgeReady() ? "Sent" : "Simulated"); }) }); })); };
    $("#oq").addEventListener("input", draw); draw();
  }

  function venuesPage(arg) {
    const s = A.site(), removed = new Set(s.venues.removed), hidden = VENUES.base.filter(v => removed.has(v.id)).concat((s.venues.added || []).filter(v => removed.has(v.id)));
    shell("venues", "Venues", "The Riga venue directory everyone sees on the website and when they buy a plan. Add your own, correct details and rates, or hide a venue.", `
      <div class="row" style="margin-bottom:14px"><button class="btn btn-primary btn-sm" id="vAdd">+ Add venue</button><input id="vq" placeholder="Search venues" style="max-width:280px"><span class="spacer"></span>${Object.keys(s.venues.edits).length || s.venues.added.length || removed.size ? '<button class="btn btn-ghost btn-sm" id="vReset">Undo all venue changes</button>' : ""}</div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Venue</th><th>Type</th><th class="num">Capacity</th><th>Rate</th><th>Source</th><th></th></tr></thead><tbody id="vb"></tbody></table></div></div>
      ${hidden.length ? `<div class="card" style="margin-top:20px"><div class="card-head"><h4>Hidden venues</h4></div>${hidden.map(v => `<div class="list-item"><div class="body"><b>${esc(v.name)}</b><p>${esc(VENUES.TYPES[v.type] || "")} · ${esc(v.area || "")}</p></div>${btn("Show again", `data-v-show="${ATTR(v.id)}"`)}</div>`).join("")}</div>` : ""}`);
    const draw = () => { const q = ($("#vq").value || "").toLowerCase();
      $("#vb").innerHTML = VENUES.list.filter(v => !q || (v.name + " " + v.area).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)).map(v => `<tr><td><b>${esc(v.name)}</b><span class="sub">${esc(v.area)}${v.address ? " · " + esc(v.address) : ""}</span></td><td>${esc(VENUES.TYPES[v.type])}</td><td class="num">${v.capacity.toLocaleString("en-US")}</td><td>${VENUES.rateText(v)}<span class="sub">${esc(VENUES.rateLabel(v))}</span></td>
        <td>${v.kind === "owner" ? '<span class="badge primary">Added by you</span>' : v.ownerEdited ? '<span class="badge warn">Edited</span>' : '<span class="badge">' + esc(v.kind === "sample" ? "Sample" : "Listed") + "</span>"}</td><td style="white-space:nowrap">${btn("Edit", `data-v-edit="${ATTR(v.id)}"`)} ${v.kind === "owner" ? btn("Delete", `data-v-del="${ATTR(v.id)}"`, "btn-danger") : btn("Hide", `data-v-hide="${ATTR(v.id)}"`)}</td></tr>`).join("");
      $$("[data-v-edit]").forEach(b => b.addEventListener("click", () => venueForm(VENUES.byId(b.dataset.vEdit))));
      $$("[data-v-hide]").forEach(b => b.addEventListener("click", async () => { const s = A.site(), v = VENUES.byId(b.dataset.vHide); s.venues.removed = [...new Set([...s.venues.removed, v.id])]; await A.saveSite(s, `Hid the venue ${v.name}.`); A.toast("Hidden", v.name + " no longer shows on the website."); refresh(); }));
      $$("[data-v-del]").forEach(b => b.addEventListener("click", () => { const v = VENUES.byId(b.dataset.vDel); confirmBox("Delete " + v.name + "?", "<p>It's removed from the directory everywhere. Events already booked there keep their details.</p>", "Delete", "btn-danger", async () => { const s = A.site(); s.venues.added = s.venues.added.filter(x => x.id !== v.id); delete s.venues.edits[v.id]; await A.saveSite(s, `Deleted the venue ${v.name}.`); }); })); };
    $("#vq").addEventListener("input", draw); draw();
    $("#vAdd").addEventListener("click", () => venueForm(null));
    $("#vReset")?.addEventListener("click", () => confirmBox("Undo all venue changes?", "<p>Your added venues, edits and hidden venues are all reset to the original directory.</p>", "Undo all", "btn-danger", async () => { const s = A.site(); s.venues = { added: [], removed: [], edits: {} }; await A.saveSite(s, "Reset the venue directory to the original."); }));
    $$("[data-v-show]").forEach(b => b.addEventListener("click", async () => { const s = A.site(); s.venues.removed = s.venues.removed.filter(id => id !== b.dataset.vShow); await A.saveSite(s, "Showed a hidden venue again."); refresh(); }));
    if (arg === "new") venueForm(null);
  }
  function venueForm(v) {
    const isNew = !v;
    A.modal(isNew ? "Add a venue" : "Edit " + v.name, `<div class="form-grid">${field("vName", "Name", v?.name || "", { full: true })}
      ${select("vType", "Type", Object.entries(VENUES.TYPES), v?.type || "club")}${field("vArea", "Area", v?.area || "", { attrs: 'placeholder="e.g. Old Town"' })}
      ${field("vAddr", "Address", v?.address || "", { full: true })}${field("vCap", "Capacity", v?.capacity || "", { type: "number" })}${field("vWeb", "Website", v?.website || "")}
      ${field("vLo", "Rent from (€)", v?.rate?.lo || "", { type: "number" })}${field("vHi", "Rent up to (€)", v?.rate?.hi || "", { type: "number" })}
      ${field("vMail", "Booking email", v?.contact?.email || "", { type: "email", full: true, hint: "Booking requests from organisers go here (in demo mode, to you)." })}
      <div class="field full"><label for="vNote">Note</label><textarea id="vNote" rows="2">${esc(v?.note || "")}</textarea></div></div><p class="msg bad" id="vMsg" role="alert"></p>`,
      { wide: true, actions: `<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-primary" id="vGo">${isNew ? "Add venue" : "Save"}</button>`, onOpen: m => m.querySelector("#vGo").addEventListener("click", async () => {
        const name = val(m, "vName"), cap = num(m, "vCap"), mail = val(m, "vMail");
        if (!name) { m.querySelector("#vMsg").textContent = "Give the venue a name."; return; }
        if (cap < 10) { m.querySelector("#vMsg").textContent = "Capacity should be at least 10."; return; }
        if (mail && !P.emailOk(mail)) { m.querySelector("#vMsg").textContent = "That email doesn't look right."; return; }
        const d = { name, type: val(m, "vType"), area: val(m, "vArea"), address: val(m, "vAddr"), capacity: cap, website: val(m, "vWeb"), rateLo: num(m, "vLo") || undefined, rateHi: num(m, "vHi") || undefined, email: mail, note: m.querySelector("#vNote").value.trim() };
        const s = A.site();
        if (isNew) { d.id = "own-" + (name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "venue") + "-" + Date.now().toString(36).slice(-3); s.venues.added.push(d); }
        else if (v.kind === "owner") s.venues.added = s.venues.added.map(x => x.id === v.id ? { ...x, ...d, id: v.id } : x);
        else s.venues.edits[v.id] = d;
        await A.saveSite(s, `${isNew ? "Added" : "Edited"} the venue ${name}.`); A.closeModal(); A.toast(isNew ? "Venue added" : "Venue saved", "It's on the website now."); location.hash = "#/a/venues";
        if (!isNew) refresh();
      }) });
  }

  function reportsPage(arg) {
    const ev = events(); const cur = ev.find(x => x.ws.id === arg) || ev[0];
    shell("reports", "Reports", "Any event's financial report as Excel, its daily report and its to-do list. Download them or email them to the organiser.", !cur ? '<div class="empty">No events yet.</div>' : `
      <div class="row" style="margin-bottom:16px">${select("rEv", "Event", ev.map(x => [x.ws.id, x.ws.event.event.name + " · " + x.c.name]), cur.ws.id)}</div>
      ${reportCards(cur.ws, true)}
      <div class="card" style="margin-top:20px"><div class="card-head"><h4>Whole agency</h4></div><p class="small muted">One workbook with every event's numbers and every order, for your own accounts.</p><div class="row"><button class="btn btn-secondary btn-sm" id="rAll">Download agency Excel</button><button class="btn btn-ghost btn-sm" id="rMailAll">Email all three reports to every organiser</button></div><p class="msg" id="rMsg" role="status"></p></div>`);
    if (!cur) return;
    $("#rEv").addEventListener("change", e => { location.hash = "#/a/reports/" + encodeURIComponent(e.target.value); });
    wireReportCards(cur.ws, true);
    $("#rAll").addEventListener("click", () => agencyExcel(ev));
    $("#rMailAll").addEventListener("click", async e => { e.target.disabled = true; let s = 0, sim = 0; for (const { ws } of ev) for (const k of ["financial", "daily", "todo"]) { const r = await A.emailReport(ws, k, { asOwner: true }); r.ok ? s++ : sim++; } $("#rMsg").textContent = `${s} sent${sim ? ", " + sim + " simulated (Google or the owner passphrase isn't set)" : ""}.`; A.audit(`Emailed reports to every organiser (${s} sent).`); e.target.disabled = false; });
  }
  function agencyExcel(ev) {
    const sum = [["Event", "Organiser", "Email", "Date", "Status", "Sold", "Capacity", "Ticket revenue", "Sponsors", "Costs", "Profit / loss"]], ord = [["Event", "Order", "Date", "Buyer", "Email", "Tickets", "Payment", "Total", "Status"]];
    ev.forEach(({ c, ws }) => { const R = A.compute(ws), E = ws.event.event; if (!R) return; const inc = R.T.revenue + R.Bu.sponsor;
      sum.push([E.name, c.name, c.email, E.date, ws.status || "active", R.T.sold, R.T.cap, { n: R.T.revenue }, { n: R.Bu.sponsor }, { n: R.Bu.totalFix }, { n: inc - R.Bu.totalFix }]);
      ws.orders.forEach(o => ord.push([E.name, o.code, String(o.at).slice(0, 16), o.buyer?.name || "", o.buyer?.email || "", o.items.map(i => i.qty + " x " + i.tier).join(", "), o.method, { n: o.total }, o.status])); });
    const bytes = REPORT.zip(REPORT.xlsxParts([{ name: "Events", rows: sum, widths: [26, 20, 26, 12, 11, 8, 9, 14, 12, 12, 13] }, { name: "All orders", rows: ord, widths: [24, 16, 17, 22, 28, 24, 14, 11, 11] }]));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = "AARON-agency-report-" + A.isoToday() + ".xlsx"; document.body.appendChild(a); a.click(); a.remove();
    A.audit("Downloaded the agency Excel report.");
  }
  // shared by the owner's Reports page and the organiser's Reports & Excel page
  function reportCards(ws, owner) {
    const R = A.compute(ws), today = A.today(ws), todo = R ? REPORT.todo(ws, R, today) : [], income = R ? R.T.revenue + R.Bu.sponsor : 0;
    const canMail = owner ? A.bridgeReady() && !!A.ownerPass.get() : A.bridgeReady() && ws.cloud;
    const mailNote = canMail ? `Goes to ${esc(ws.customer.email)}.` : owner ? "Google or the owner passphrase isn't set, so emails are simulated." : "Google isn't connected for this event, so emails are simulated. Download always works.";
    return `<div class="grid g3">
      <div class="card"><div class="card-head"><h4>Financial report</h4><span class="badge ok">Excel</span></div><p class="small muted">Summary, ticket tiers, sales channels, every order, costs, income and artists, with VAT split out.</p>
        ${R ? `<div class="stat-row small" style="margin:10px 0"><b>${eur(income)}</b> income · <b>${eur(R.Bu.totalFix)}</b> costs · <b style="color:${income - R.Bu.totalFix >= 0 ? "var(--ok)" : "var(--bad)"}">${eur(income - R.Bu.totalFix)}</b></div>` : ""}
        <div class="row"><button class="btn btn-primary btn-sm" data-rep-dl>Download Excel</button><button class="btn btn-secondary btn-sm" data-rep-mail="financial">Email ${owner ? "it to the organiser" : "me the Excel"}</button></div></div>
      <div class="card"><div class="card-head"><h4>Daily report</h4></div><p class="small muted">Tickets, money, what the agents did today and what needs a decision.</p><div class="row" style="margin-top:12px"><button class="btn btn-secondary btn-sm" data-rep-view="daily">Read it</button><button class="btn btn-secondary btn-sm" data-rep-mail="daily">Email ${owner ? "it" : "me"}</button></div></div>
      <div class="card"><div class="card-head"><h4>To-do list</h4><span class="badge ${todo.some(t => t.level === "urgent") ? "bad" : todo.length ? "warn" : "ok"}">${todo.length}</span></div>
        <div class="stack" style="gap:8px;margin:8px 0 12px">${todo.slice(0, 5).map(t => `<div class="small"><span class="mono muted">${esc(t.when)}</span> · ${esc(t.what)}</div>`).join("") || '<div class="small muted">Nothing needs doing right now.</div>'}${todo.length > 5 ? `<div class="small muted">+ ${todo.length - 5} more</div>` : ""}</div>
        <div class="row"><button class="btn btn-secondary btn-sm" data-rep-view="todo">See all</button><button class="btn btn-secondary btn-sm" data-rep-mail="todo">Email ${owner ? "it" : "me"}</button></div></div></div>
      <p class="small muted" style="margin-top:10px">${mailNote}</p>`;
  }
  function wireReportCards(ws, owner) {
    $$("[data-rep-dl]").forEach(b => b.addEventListener("click", () => { A.excelReport(ws); if (owner) A.audit("Downloaded the financial report for " + ws.event.event.name + "."); }));
    $$("[data-rep-view]").forEach(b => b.addEventListener("click", () => { const r = A.reportText(ws, b.dataset.repView); if (r) A.modal(r.subject, `<pre class="pre-wrap" style="white-space:pre-wrap;font:inherit;margin:0">${esc(r.body)}</pre>`, { wide: true }); }));
    $$("[data-rep-mail]").forEach(b => b.addEventListener("click", async () => { b.disabled = true; const k = b.dataset.repMail, r = await A.emailReport(ws, k, { asOwner: owner });
      A.toast(r.ok ? "Sent" : r.error ? "Not sent" : "Simulated", r.ok ? "It's on its way to " + ws.customer.email + (k === "financial" ? ", with the Excel file attached." : ".") : r.error || "Google isn't connected, so it went to the outbox as simulated.", 6000);
      if (owner) A.audit(`Emailed the ${k} report for ${ws.event.event.name}.`); b.disabled = false; }));
  }

  function trashPage() {
    const t = A.trash();
    shell("trash", "Trash", "Deleted events stay here for 30 days. Restore brings back the event, its shop, orders and the organiser's access.", `<div class="card">${t.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Event</th><th>Organiser</th><th>Deleted</th><th>Gone for good</th><th></th></tr></thead><tbody>${t.map(x => `<tr><td><b>${esc(x.ws.event.event.name)}</b><span class="sub">${x.ws.orders.length} orders</span></td><td>${esc(x.customer?.name || "—")}</td><td>${esc(x.at.slice(0, 10))}</td><td>${esc(A.addDays(x.at.slice(0, 10), 30))}</td><td style="white-space:nowrap">${btn("Restore", `data-t-res="${ATTR(x.at)}"`)} ${btn("Delete forever", `data-t-del="${ATTR(x.at)}"`, "btn-danger")}</td></tr>`).join("")}</tbody></table></div><div class="row" style="margin-top:14px"><button class="btn btn-ghost btn-sm" id="tEmpty">Empty Trash</button></div>` : '<div class="empty">Trash is empty.</div>'}</div>`);
    $$("[data-t-res]").forEach(b => b.addEventListener("click", async () => { await A.restoreEvent(b.dataset.tRes); A.toast("Restored", "The event, shop and dashboard are back."); refresh(); }));
    $$("[data-t-del]").forEach(b => b.addEventListener("click", () => confirmBox("Delete forever?", "<p>This can't be undone. The event and all its buyers' details are erased.</p>", "Delete forever", "btn-danger", async () => { A.purgeTrash(b.dataset.tDel); })));
    $("#tEmpty")?.addEventListener("click", () => confirmBox("Empty the Trash?", "<p>Every event in Trash is erased for good.</p>", "Empty Trash", "btn-danger", async () => { A.purgeTrash(); }));
  }
  function auditPage() {
    const l = A.auditLog();
    shell("audit", "Audit log", "Every change made from this console, newest first. Kept in this browser (last 500).", `<div class="card">${l.map(a => `<div class="list-item"><div class="ic">✎</div><div class="body"><b class="mono small">${esc(a.at)}</b><p>${esc(a.text)}</p></div></div>`).join("") || '<div class="empty">Nothing yet.</div>'}</div>`);
  }
  function securityPage() {
    shell("security", "Login &amp; <span class='it'>security</span>", "", `<div class="grid g2">
      <form class="card" id="sForm" novalidate><h4>Owner login</h4><p class="small muted">${A.ownerDefault() ? "You're on the default login (admin123 / admin123). Pick your own now: the default stops working the moment you save." : "Signed in as <b>" + esc(A.ownerUser()) + "</b>."}</p>
        <div class="stack" style="margin-top:12px">${field("sOld", "Current password", "", { type: "password", attrs: 'autocomplete="current-password"' })}${field("sUser", "New username", A.ownerUser(), { attrs: 'autocomplete="username"' })}${field("sNew", "New password", "", { type: "password", hint: "12+ characters. A short sentence is easiest to remember.", attrs: 'autocomplete="new-password"' })}${field("sNew2", "New password again", "", { type: "password", attrs: 'autocomplete="new-password"' })}</div>
        <p class="msg bad" id="sMsg" role="alert"></p><button class="btn btn-primary" type="submit">Save new login</button></form>
      <div class="stack"><div class="card"><h4>Every device (Google backend)</h4><p class="small muted">Your changes reach other phones and computers through the Google Sheet. The backend checks the owner passphrase (script property <span class="mono">OWNER_PASSPHRASE</span>); it's kept for this tab only.</p>
        ${field("sPass", "Owner passphrase", A.ownerPass.get(), { type: "password", attrs: 'autocomplete="off"' })}<div class="row" style="margin-top:10px"><button class="btn btn-secondary btn-sm" id="sPassGo">Save &amp; test</button><span class="badge ${A.bridgeReady() ? "ok" : ""}"><i></i>Google ${A.bridgeReady() ? "connected" : "not connected"}</span></div><p class="msg" id="sPassMsg" role="status"></p></div>
        <div class="card"><h4>Sessions</h4><p class="small muted">Signs out every customer and owner session in this browser, including yours.</p><button class="btn btn-danger btn-sm" id="sAll">Sign everyone out</button></div></div></div>`);
    $("#sForm").addEventListener("submit", async e => { e.preventDefault(); const m = t => { $("#sMsg").textContent = t; };
      if (!await A.ownerLogin(A.ownerUser(), $("#sOld").value)) return m("The current password isn't right.");
      const u = $("#sUser").value.trim().toLowerCase(), p = $("#sNew").value;
      if (!/^[a-z0-9._-]{3,40}$/.test(u)) return m("Username: 3–40 letters, numbers, dots, dashes."); if (p.length < 12) return m("Use at least 12 characters."); if (p !== $("#sNew2").value) return m("The two new passwords don't match.");
      if (u === "admin123" && p === "admin123") return m("Pick something other than the default.");
      await A.setOwner(u, p); A.toast("Saved", "Use your new login from now on."); refresh(); });
    $("#sPassGo").addEventListener("click", async () => { const v = $("#sPass").value; A.ownerPass.set(v); if (!A.bridgeReady()) { $("#sPassMsg").textContent = "Saved for this tab. Connect Google in Integrations to use it."; return; }
      const r = await A.bridge({ action: "owner", passphrase: v }); $("#sPassMsg").textContent = r.ok ? "Works. Your changes now reach every device." : (r.error || "That didn't work."); if (!r.ok) A.ownerPass.set(""); else A.audit("Connected the owner passphrase for live sync."); });
    $("#sAll").addEventListener("click", () => confirmBox("Sign everyone out?", "<p>Every session in this browser ends, including yours.</p>", "Sign everyone out", "btn-danger", async () => { A.audit("Signed every session out."); A.signOutEverywhere(); location.href = "owner.html"; }));
  }

  /* ---------- organiser: Reports & Excel ---------- */
  window.MODULES = window.MODULES || {};
  MODULES.reports = () => {
    const ws = P.ws, a = ws.automation;
    P.shell("reports", "Reports &amp; <span class='it'>Excel</span>", "Your numbers whenever you want them: download the Excel file, have it emailed, or reply REPORT to any AARON email.", `
      ${reportCards(ws, false)}
      <div class="grid g2" style="margin-top:20px">
        <div class="card"><div class="card-head"><h4>Sent to you automatically</h4></div><div class="stack" style="gap:12px">
          <label class="switch"><input type="checkbox" data-auto="dailyReport" ${a.dailyReport ? "checked" : ""}><span class="track"></span><span>Daily report<span class="small muted" style="display:block">Every morning: tickets, money and what needs you.</span></span></label>
          <label class="switch"><input type="checkbox" data-auto="weeklyExcel" ${a.weeklyExcel ? "checked" : ""}><span class="track"></span><span>Excel financial report every Monday<span class="small muted" style="display:block">The full workbook, attached.</span></span></label>
          <label class="switch"><input type="checkbox" data-auto="todoEmail" ${a.todoEmail ? "checked" : ""}><span class="track"></span><span>To-do list every Monday<span class="small muted" style="display:block">What's due in the next three weeks.</span></span></label>
          <label class="switch"><input type="checkbox" data-auto="finalReport" ${a.finalReport ? "checked" : ""}><span class="track"></span><span>Event-day final report<span class="small muted" style="display:block">Everything sold, spent and earned, with the Excel file.</span></span></label></div>
          <p class="small muted" style="margin-top:12px">${A.bridgeReady() && ws.cloud ? "These go out from Google every morning, even when nobody has the dashboard open." : "These go out every morning once Google is connected and Cloud automation is on in Settings."}</p></div>
        <div class="card"><div class="card-head"><h4>Ask by email</h4></div><p class="small muted">Reply to any email from AARON with the word <b>REPORT</b> in the subject, from ${esc(ws.customer.email)}. The Excel financial report comes back within about 15 minutes. Write <b>TODO</b> for your to-do list.</p>
          <div class="card soft" style="margin-top:12px;padding:14px"><span class="mono small">To: the AARON email you got<br>Subject: REPORT ${esc(ws.event.event.name)}</span></div>
          <p class="small muted" style="margin-top:12px">Only your registered email gets your numbers. Up to 6 requests a day.</p></div></div>
      <div class="card" style="margin-top:20px"><div class="card-head"><h4>Reports sent</h4></div>${ws.outbox.filter(m => /report|update/i.test(m.kind)).slice(0, 10).map(m => `<div class="list-item"><div class="ic">✉</div><div class="body"><b>${esc(m.subject)}</b><p class="small muted">${esc(m.at)} · ${P.msgBadge ? P.msgBadge(m.status) : esc(m.status)}</p></div></div>`).join("") || '<div class="empty">No reports sent yet.</div>'}</div>`);
    wireReportCards(ws, false);
    $$("[data-auto]").forEach(c => c.addEventListener("change", () => { ws.automation[c.dataset.auto] = c.checked; P.save(false); A.toast("Saved", c.checked ? "Turned on." : "Turned off."); }));
  };

  /* ---------- Find anything (Ctrl/Cmd + K) ---------- */
  function findItems() {
    const s = A.session.get(); if (!s) return [];
    if (location.hash.startsWith("#/a")) {
      return [...NAV.map(([k, , l]) => ({ t: l, s: "Owner console", h: "#/a" + (k ? "/" + k : "") })),
        { t: "Add a customer and event", s: "Customers", h: "#/a/customers/new" }, { t: "Add a venue", s: "Venues", h: "#/a/venues/new" }, { t: "Change my password", s: "Login & security", h: "#/a/security" },
        ...events().flatMap(({ c, ws }) => [{ t: ws.event.event.name, s: "Open the dashboard · " + c.name, h: "#/a/view/" + encodeURIComponent(c.id) }, { t: ws.event.event.name + " reports", s: "Excel, daily report, to-do", h: "#/a/reports/" + encodeURIComponent(ws.id) }]),
        ...rows().map(({ c }) => ({ t: c.name, s: "Customer · " + c.email, h: "#/a/customers" }))];
    }
    return [["home", "Home and alerts"], ["tickets", "Tickets & box office"], ["tickets/orders", "Orders and refunds"], ["tickets/checkin", "Door check-in"], ["tickets/codes", "Promo codes"], ["contracts", "Contracts & riders"], ["promo", "Promo studio: posts, stories, SMS"], ["promo/poster", "Poster with QR"],
      ["sponsors", "Sponsors"], ["venue", "Venue & running order"], ["safety", "Crowd safety"], ["budget", "Budget & finance"], ["producer", "Producer: approvals and outbox"], ["reports", "Reports & Excel"], ["brand", "Brand & look"], ["settings", "Settings, mode and account"]]
      .map(([h, t]) => ({ t, s: "Your dashboard", h: "#/c/" + h })).concat([{ t: "Download the Excel financial report", s: "Reports", act: () => P.ws && A.excelReport(P.ws) }, { t: "Open my ticket shop", s: "Public page", h: P.ws ? "tickets.html?e=" + encodeURIComponent(P.ws.id) : "#/c" }, { t: "Ask the assistant", s: "Chat", act: () => window.AARON_CHAT?.open?.(true) }]);
  }
  function openFind() {
    const items = findItems(); if (!items.length) return;
    A.modal("Find anything", `<input id="fq" placeholder="Type a page, event, customer or action" autocomplete="off" style="width:100%"><div id="fl" class="stack" style="gap:4px;margin-top:12px;max-height:50vh;overflow:auto" role="listbox"></div>`, { onOpen: v => {
      const q = v.querySelector("#fq"), l = v.querySelector("#fl"); let sel = 0, shown = [];
      const go = it => { A.closeModal(); if (it.act) it.act(); else if (/^#/.test(it.h)) location.hash = it.h.slice(1) ? it.h : "#/"; else location.href = it.h; };
      const draw = () => { const s = q.value.toLowerCase().trim(); shown = items.filter(i => !s || (i.t + " " + i.s).toLowerCase().includes(s)).slice(0, 12); sel = Math.min(sel, Math.max(0, shown.length - 1));
        l.innerHTML = shown.map((i, n) => `<button type="button" class="list-item find-item${n === sel ? " on" : ""}" role="option" aria-selected="${n === sel}" data-i="${n}" style="text-align:left;width:100%;background:${n === sel ? "var(--soft)" : "none"};border:0;border-radius:10px;padding:10px 12px;color:inherit;cursor:pointer"><div class="body"><b>${esc(i.t)}</b><p class="small muted" style="margin:0">${esc(i.s)}</p></div></button>`).join("") || '<div class="empty">Nothing found. Try the assistant.</div>';
        l.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => go(shown[+b.dataset.i]))); };
      q.addEventListener("input", () => { sel = 0; draw(); });
      q.addEventListener("keydown", e => { if (e.key === "ArrowDown") { sel = Math.min(shown.length - 1, sel + 1); draw(); e.preventDefault(); } if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } if (e.key === "Enter" && shown[sel]) go(shown[sel]); });
      draw(); setTimeout(() => q.focus(), 40);
    } });
  }
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openFind(); } });
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-find]")) openFind(); });
  // a search button in every dashboard top bar
  new MutationObserver(() => { const bar = document.querySelector(".topbar .in"); if (bar && !bar.querySelector("[data-find]")) { const b = document.createElement("button"); b.type = "button"; b.className = "btn btn-ghost btn-sm find-btn"; b.dataset.find = ""; b.innerHTML = '⌕ <span>Find</span> <span class="kbd">Ctrl K</span>'; const sp = bar.querySelector(".spacer"); sp ? sp.after(b) : bar.appendChild(b); } })
    .observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- router ---------- */
  window.OWNERUI = { NAV, view(page, arg, legacy) {
    lastPage = page; lastArg = arg;
    if (!page) return overview();
    if (page === "events") return eventsPage();
    if (page === "customers") return customersPage(arg);
    if (page === "orders") return ordersPage();
    if (page === "venues") return venuesPage(arg);
    if (page === "reports") return reportsPage(arg);
    if (page === "trash") return trashPage();
    if (page === "audit") return auditPage();
    if (page === "security") return securityPage();
    return legacy(page, arg);
  }, reportCards, openFind };
})();
