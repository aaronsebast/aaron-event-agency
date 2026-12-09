/* AARON · portal: login, plan purchase + onboarding, customer dashboard shell, home, settings, admin. */
(function () {
  "use strict";
  const { $, $$, esc, eur, eur2, nice, niceLong } = A;
  const P = window.P = { ws: null, R: null, s: null, route: [] };
  window.MODULES = window.MODULES || {};

  /* ---------- routing ---------- */
  async function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
    P.route = parts; P.s = A.session.get();
    const [area, page, arg] = parts;
    if (!area) { location.replace(P.s ? (P.s.role === "admin" && !P.s.viewAs ? "#/a" : "#/c") : "#/login"); return; }
    if (area === "login") return P.s ? (location.hash = P.s.role === "admin" ? "#/a" : "#/c") : viewLogin();
    if (area === "demo") { if (A.demoLogin()) { P.ws = null; location.replace("#/c"); } else location.replace("#/login"); return; }
    if (area === "admin-setup") { location.replace("owner.html"); return; }
    if (area === "forgot") return viewForgot();
    if (area === "buy") { if (page === "v" && arg) { const st = B.get(); st.ev.venueId = arg; const v = window.VENUES && VENUES.byId(arg); if (v) prefillVenue(st, v); B.set(st); location.replace("#/buy"); return; } return viewBuy(page); }
    if (area === "logout") { A.session.clear(); location.hash = "#/login"; return; }
    if (window.BRAND && !/^#\/c(\/|$)/.test(location.hash)) BRAND.reset();
    if (!P.s) { location.hash = "#/login"; return; }
    if (area === "a") { if (P.s.role !== "admin") { location.hash = "#/c"; return; } return window.OWNERUI ? OWNERUI.view(page || "", arg, viewAdmin) : viewAdmin(page || "", arg); }
    if (area === "c") {
      const cid = P.s.role === "admin" ? P.s.viewAs : P.s.customerId;
      const cust = cid && A.findCustomer(cid);
      if (!cust) { if (P.s.role === "admin") { location.hash = "#/a/customers"; return; } A.session.clear(); location.hash = "#/login"; return; }
      if (cust.suspended && P.s.role !== "admin") { A.session.clear(); A.toast("Account paused", "Your account has been paused by AARON. Please get in touch.", 7000); location.hash = "#/login"; return; }
      let ws = A.getWs(cust.wsId);
      if (!ws) { $("#view").innerHTML = `<div class="wrap" style="padding:80px 0;max-width:640px"><span class="eyebrow">Your event</span><h1 style="margin-top:12px">${cust.removedEvent ? esc(cust.removedEvent) + " was removed" : "No event here yet"}</h1><p class="lead">${cust.removedEvent ? "AARON has removed this event, so its ticket shop is closed and the details are no longer available. If you think this is a mistake, get in touch and we'll sort it out." : "This workspace isn't in this browser."}</p><div class="row" style="margin-top:20px"><a class="btn btn-primary" href="https://wa.me/37125449941" target="_blank" rel="noopener">Contact AARON</a><a class="btn btn-ghost" href="#/logout">Sign out</a></div></div>`; return; }
      if (!P.ws || P.ws.id !== ws.id) { ws = await A.pullCloud(ws); }   // first open: take Google's newer copy if there is one
      P.ws = ws; P.cust = cust; P.R = A.compute(ws); if (window.LIVE) LIVE.watching = [ws.id];
      if (!P.autoRanFor || P.autoRanFor !== ws.id + A.today(ws)) { P.autoRanFor = ws.id + A.today(ws); if (P.s.role !== "admin") { await A.runAutomation(ws, { quiet: true }); P.R = A.compute(ws); } }
      const pg = page || "home";
      if (pg === "home") return viewHome();
      if (pg === "settings") return viewSettings();
      if (MODULES[pg]) return MODULES[pg](arg);
      location.hash = "#/c"; return;
    }
    location.hash = "#/login";
  }
  addEventListener("hashchange", route);
  // live: when the owner or another tab changes something, show it here straight away
  if (window.LIVE) LIVE.on(({ keys, remote }) => {
    const mine = P.ws ? A.wsKey(P.ws.id) : "", hit = keys.some(k => k === mine || k === "aaron-customers" || k === "aaron-site" || (location.hash.startsWith("#/a") && /^aaron-(ws-|trash|customers)/.test(k)));
    if (!hit) return;
    const busy = document.querySelector(".modal-backdrop, dialog[open]") || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    const apply = () => { P.ws = null; route(); };
    if (busy) A.toast("Updated", (remote ? "Changes came in from AARON." : "This was changed in another tab.") + " It will refresh when you're done here.", 5000);
    else { apply(); if (!location.hash.startsWith("#/a")) A.toast("Updated just now", remote ? "AARON changed something on your event." : "Changed in another tab.", 3500); }
  });
  document.addEventListener("DOMContentLoaded", async () => { await A.ensureSeed(); route(); });
  P.save = (rerender = true) => { A.saveWs(P.ws); P.R = A.compute(P.ws); if (rerender) route(); };
  P.go = h => { location.hash = h; };

  /* ---------- customer shell ---------- */
  const NAV = [["home", "◆", "Home"], ["tickets", "1", "Tickets & box office"], ["contracts", "2", "Contracts & riders"], ["promo", "3", "Promo studio"], ["sponsors", "4", "Sponsors"],
    ["venue", "5", "Venue & run-of-show"], ["safety", "6", "Crowd safety"], ["budget", "7", "Budget & finance"], ["producer", "8", "Producer & reports"], ["reports", "▤", "Reports & Excel"], ["brand", "✦", "Brand & look"], ["settings", "⚙", "Settings"]];
  P.attention = () => (window.AUTO ? AUTO.attention(P.ws, P.R, A.today(P.ws)) : []);
  P.shell = (active, title, intro, body, { actions = "" } = {}) => {
    const ws = P.ws, E = ws.event.event, att = P.attention();
    const urgent = att.filter(a => a.level === "urgent").length, pend = ws.approvals.filter(a => a.status === "pending").length;
    const counts = { home: urgent ? [urgent, ""] : null, contracts: ws.event.bookings.filter(b => b.escalated && !b.contract_signed).length ? [ws.event.bookings.filter(b => b.escalated && !b.contract_signed).length, ""] : null, producer: pend ? [pend, "p"] : null };
    if (window.BRAND) BRAND.apply(BRAND.get(ws).dash);
    const daysTo = A.days(A.today(ws), E.date);
    const adminView = P.s.role === "admin";
    $("#view").innerHTML = `
    ${ws.status === "cancelled" || ws.status === "paused" ? `<div class="note-bar ${ws.status === "cancelled" ? "bad" : "warn"}" role="status" style="margin:0 0 16px"><b>${ws.status === "cancelled" ? "This event has been cancelled by AARON." : "Ticket sales are paused by AARON."}</b> ${ws.statusReason ? esc(ws.statusReason.replace(/[.\s]+$/, "")) + "." : ""} ${ws.status === "cancelled" ? "The ticket shop is closed and buyers have been told." : "The shop shows the event but nobody can buy until sales resume."}</div>` : ""}
    ${adminView ? `<div class="demo-ribbon" style="position:static"><span>Admin view of <b>${esc(P.cust.name)}</b>'s dashboard</span><span class="spacer"></span><a class="btn btn-xs btn-secondary" href="#/a/customers">Back to admin</a></div>` : ""}
    <div class="app">
      <aside class="side"><div class="top"><a class="brand" href="#/c"><span class="mark">A</span><span>AARON<small>${esc(A.PLANS[ws.plan]?.name || "")} plan</small></span></a></div>
        <div class="ev-switch"><b>${esc(E.name)}</b><small>${esc(nice(E.date))} · ${esc(E.venue)} · ${daysTo >= 0 ? daysTo + " days to go" : "event passed"}</small></div>
        <nav aria-label="Dashboard">${NAV.map(([k, n, l]) => `${k === "tickets" ? '<div class="grp">Your 8 agents</div>' : k === "brand" ? '<div class="grp">Account</div>' : ""}<a href="#/c${k === "home" ? "" : "/" + k}" class="${k === active ? "on" : ""}"><span class="n">${n}</span>${l}${counts[k] ? `<span class="cnt ${counts[k][1]}">${counts[k][0]}</span>` : ""}</a>`).join("")}
          <div class="grp">Public</div><a href="tickets.html?e=${encodeURIComponent(ws.id)}" target="_blank" rel="noopener"><span class="n">↗</span>Your ticket shop</a><a href="dashboard.html?event=${encodeURIComponent(ws.id)}" target="_blank" rel="noopener"><span class="n">↗</span>Live AI agency run</a></nav>
        <div class="me"><div class="av">${esc(ws.customer.name[0] || "?")}</div><div><b>${esc(ws.customer.name)}</b><small>${esc(ws.customer.company || ws.customer.email)}</small></div><a class="icon-btn" href="#/logout" title="Sign out" aria-label="Sign out">⎋</a></div></aside>
      <div class="main">
        <div class="mob-nav">${NAV.map(([k, n, l]) => `<a href="#/c${k === "home" ? "" : "/" + k}" class="${k === active ? "on" : ""}">${n === "◆" || n === "⚙" || n === "✦" ? "" : n + " "}${l.split(" ")[0]}${counts[k] ? " · " + counts[k][0] : ""}</a>`).join("")}<a href="#/logout">Sign out</a></div>
        <div class="topbar"><div class="in"><div><div class="crumb">${esc(E.name)}${ws.clockOffset ? ` · <span class="badge warn">Simulated date ${esc(A.today(ws))}</span>` : ""}</div><h1>${title}</h1></div><span class="spacer"></span>
          <div class="seg" role="group" aria-label="Automation mode">${["manual", "semi", "full"].map(m => `<button type="button" data-mode="${m}" aria-pressed="${ws.mode === m}" title="${esc(A.MODES[m].short)}">${{ manual: "Manual", semi: "Semi-auto", full: "Full auto" }[m]}</button>`).join("")}</div>${actions}</div></div>
        <div class="content">${intro ? `<div class="page-intro"><div><p style="margin:0">${intro}</p></div></div>` : ""}${body}</div></div></div>`;
    $$("[data-mode]").forEach(b => b.addEventListener("click", () => {
      const m = b.dataset.mode; if (m === ws.mode) return;
      ws.mode = m; A.log(ws, "Event Producer", `Automation mode changed to ${A.MODES[m].label}.`); A.toast("Mode: " + A.MODES[m].label, A.MODES[m].short); P.save();
    }));
    window.scrollTo(0, 0);
  };

  /* ---------- login, demo, admin setup ---------- */
  const authArt = () => `<div class="art"><canvas class="fx" id="authFx" aria-hidden="true"></canvas><a class="brand" href="index.html" style="position:relative"><span class="mark">A</span><span>AARON<small>AI event production · Riga</small></span></a>
        <blockquote style="position:relative">"Twenty-one days to go.<br><span class="it">Here's what needs you today.</span>"</blockquote><div class="muted small" style="position:relative">Your eight agents worked through the night.</div></div>`;
  const authFx = () => { const c = $("#authFx"); if (c && window.FX) FX.field(c, { intensity: .8 }); };
  function viewLogin() {
    $("#view").innerHTML = `<div class="auth">${authArt()}
      <div class="form"><div class="box">
        <h2 style="font-size:36px">Welcome back</h2><p class="muted" style="margin:8px 0 26px">Log in to your event dashboard.</p>
        <form id="lf" novalidate class="stack">
          <div class="field"><label for="lu">Email or username</label><input id="lu" autocomplete="username" required></div>
          <div class="field"><label for="lp">Password</label><input id="lp" type="password" autocomplete="current-password" required></div>
          <div class="row" style="justify-content:space-between"><label class="check"><input type="checkbox" id="lk"> Keep me signed in on this device</label><a class="small" href="#/forgot">Forgot password?</a></div>
          <div class="msg bad" id="lerr" role="alert"></div>
          <button class="btn btn-primary btn-lg" style="width:100%" type="submit">Log in</button>
        </form>
        <div class="callout demo" style="margin-top:22px"><b>Just looking?</b> Open the example event's dashboard. No account or password needed, and nothing leaves this browser.<div style="margin-top:12px"><a class="btn btn-secondary" href="#/demo">Try the demo dashboard</a></div></div>
        <p class="small muted center" style="margin-top:18px">New here? <a href="#/buy">Choose a plan and set up your event</a></p>
        <p class="tiny center muted" style="margin-top:16px"><a href="index.html">← Back to the website</a></p>
      </div></div></div>`;
    authFx();
    const lockMsg = () => { const n = A.loginLocked(); if (n) $("#lerr").textContent = `Too many tries. Wait ${n > 90 ? Math.ceil(n / 60) + " minutes" : n + " seconds"} and try again.`; return n; };
    lockMsg();
    $("#lf").addEventListener("submit", async e => {
      e.preventDefault(); if (lockMsg()) return;
      const btn = e.submitter || $("#lf button[type=submit]"); btn.disabled = true;
      const s = await A.login($("#lu").value, $("#lp").value); btn.disabled = false;
      if (!s) { if (!lockMsg()) $("#lerr").textContent = "That email or username and password don't match."; return; }
      A.session.set(s, $("#lk").checked); P.ws = null; location.hash = s.role === "admin" ? "#/a" : "#/c";
    });
    setTimeout(() => $("#lu")?.focus(), 30);
  }
  function viewForgot() {
    $("#view").innerHTML = `<div class="auth">${authArt()}<div class="form"><div class="box">
      <h2 style="font-size:34px">Forgot your password?</h2>
      <p class="muted" style="margin:10px 0 18px">In this prototype accounts live only in this browser, so there's no reset email yet. Message AARON on WhatsApp and we'll help you get back in. A real launch adds email reset links.</p>
      <div class="row"><a class="btn btn-primary" href="https://wa.me/37125449941?text=${encodeURIComponent("Hi AARON, I can't log in to my dashboard.")}" target="_blank" rel="noopener">Message AARON on WhatsApp</a><a class="btn btn-secondary" href="#/login">Back to log in</a></div></div></div></div>`;
    authFx();
  }
  function viewAdminSetup() {
    const exists = A.adminExists();
    $("#view").innerHTML = `<div class="auth">${authArt()}<div class="form"><div class="box">
      <h2 style="font-size:34px">Agency admin</h2>
      ${exists ? `<p class="muted" style="margin:10px 0 18px">An admin passphrase is already set in this browser. Log in with the username <span class="mono">admin</span> and that passphrase.</p><a class="btn btn-primary" href="#/login">Go to log in</a>`
        : `<p class="muted" style="margin:10px 0 18px">No admin exists in this browser yet. Choose a passphrase of at least 10 characters. It's stored here only as a salted hash; there is no default admin password.</p>
      <form id="af" class="stack" novalidate><div class="field"><label for="ap1">Admin passphrase</label><input id="ap1" type="password" autocomplete="new-password"></div><div class="field"><label for="ap2">Repeat it</label><input id="ap2" type="password" autocomplete="new-password"></div><div class="msg bad" id="aerr" role="alert"></div><button class="btn btn-primary btn-lg" type="submit">Create admin</button></form>`}
      <p class="tiny muted" style="margin-top:18px">This prototype keeps accounts in the browser, so whoever controls this browser controls its admin. A real launch moves accounts to a server.</p></div></div></div>`;
    authFx();
    $("#af")?.addEventListener("submit", async e => {
      e.preventDefault(); const a = $("#ap1").value, b = $("#ap2").value, issue = A.passIssue(a);
      if (issue) { $("#aerr").textContent = issue; return; } if (a !== b) { $("#aerr").textContent = "The two passphrases don't match."; return; }
      if (A.adminExists()) { location.hash = "#/login"; return; }
      await A.setAdmin(a); A.session.set({ role: "admin", name: "Agency admin", user: "admin" }); A.toast("Admin created", "Signed in as admin."); location.hash = "#/a";
    });
  }

  /* ---------- venue picker (directory in venues.js) ---------- */
  const venueRow = (v, current) => `<button type="button" class="list-item vpick ${v.id === current ? "on" : ""}" data-vpick="${esc(v.id)}" style="width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-bottom:1px solid var(--line);cursor:pointer">
      <div class="ic">${{ club: "◆", bar: "◇", pub: "◈", hall: "▣", outdoor: "✿", arena: "◎" }[v.type] || "•"}</div><div class="body"><b>${esc(v.name)}</b> ${v.kind === "sample" ? '<span class="badge demo">Sample</span>' : ""}<p>${esc(VENUES.TYPES[v.type])} · ${esc(v.area)} · up to ${v.capacity.toLocaleString("en-US")}${v.capSource === "AARON estimate" ? " (est.)" : ""}</p></div>
      <div style="text-align:right;white-space:nowrap"><b>${VENUES.rateText(v)}</b><div class="tiny muted">${esc(VENUES.rateLabel(v))}</div></div></button>`;
  P.venuePicker = ({ cap = 0, current = "", onPick }) => {
    let type = "";
    A.modal("Choose a venue in Riga", `<p class="small muted" style="margin-top:0">Rents are guide prices: estimates for listed venues and made-up numbers for sample ones. The venue confirms the real price when it answers.</p>
      <div class="vfilters" style="margin:12px 0"><input id="vpq" type="search" placeholder="Search name or area" aria-label="Search venues"><label class="check small"><input type="checkbox" id="vpcap" ${cap ? "checked" : ""}> Fits ${cap || "my"} guests</label></div>
      <div class="chips" id="vpt">${[["", "All"], ...Object.entries(VENUES.TYPES)].map(([k, l]) => `<button type="button" class="chip ${k === type ? "on" : ""}" data-t="${k}" aria-pressed="${k === type}">${esc(l)}</button>`).join("")}</div>
      <div id="vpl" style="max-height:min(52vh,460px);overflow:auto;margin-top:12px"></div>`, { wide: true, onOpen: v => {
      const draw = () => {
        const list = VENUES.search({ q: v.querySelector("#vpq").value, type, minCap: v.querySelector("#vpcap").checked ? cap : 0 });
        v.querySelector("#vpl").innerHTML = list.map(x => venueRow(x, current)).join("") || '<div class="empty">No venue matches. Try fewer filters.</div>';
        v.querySelectorAll("[data-vpick]").forEach(b => b.addEventListener("click", () => onPick(VENUES.byId(b.dataset.vpick))));
      };
      v.querySelector("#vpq").addEventListener("input", draw); v.querySelector("#vpcap").addEventListener("change", draw);
      v.querySelector("#vpt").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; type = b.dataset.t; v.querySelectorAll("#vpt .chip").forEach(c => { c.classList.toggle("on", c.dataset.t === type); c.setAttribute("aria-pressed", c.dataset.t === type); }); draw(); });
      draw();
    } });
  };
  function prefillVenue(st, v) {
    st.ev.venueId = v.id; st.ev.venue = v.name.replace(/ \(sample\)$/, ""); st.ev.address = v.address || v.area || "";
    if (!st.ev.capacity || st.ev.capacity > v.capacity) st.ev.capacity = Math.min(v.capacity, A.PLANS[st.plan]?.up || v.capacity);
    st.cost.venueHire = Math.round((v.rate.lo + v.rate.hi) / 2 / 50) * 50;
  }

  /* ---------- buy a plan + onboarding ---------- */
  const STEPS = ["Plan", "Account", "Event", "Audience & tickets", "People & contacts", "Automation", "Payment"];
  const defaults = () => ({ step: 0, plan: "studio", name: "", email: "", phone: "", company: "", password: "",
    ev: { name: "", genre: "Concert", date: A.addDays(A.isoToday(), 60), doors: "19:00", musicEnd: "23:30", curfew: "00:00", venue: "", venueId: "", address: "", capacity: 400, tagline: "" },
    aud: { ages: "20 to 35", segments: ["Young professionals", "Music lovers"], languages: ["English", "Latvian"], areas: "Riga", interests: "", tone: "Warm, elegant and a little playful" },
    tix: { earlyPrice: 18, earlyLimit: 80, regularPrice: 28, vipPrice: 55, vipLimit: 40, soldElsewhere: 0 },
    cost: { venueHire: 2000, production: 1200, sound: 1400, staff: 700, promo: 500, insurance: 250, other: 200, guards: 4, lanes: 2 },
    acts: [{ act: "", contact: "", email: "", phone: "", fee: 0, start: "20:00", end: "21:00", status: "draft" }],
    contacts: [{ name: "", role: "Venue manager", person: "", email: "", phone: "" }, { name: "", role: "Security company", person: "", email: "", phone: "" }],
    mode: "semi", autoContracts: true, dailyReport: true, socials: { instagram: "", facebook: "", tiktok: "", website: "" } });
  const B = { get() { try { return JSON.parse(sessionStorage.getItem("aaron-buy")) || defaults(); } catch (e) { return defaults(); } }, set(v) { try { sessionStorage.setItem("aaron-buy", JSON.stringify(v)); } catch (e) {} } };
  function viewBuy(planArg) {
    const st = B.get(); if (planArg && A.PLANS[planArg] && st.step === 0) st.plan = planArg;
    const plan = A.PLANS[st.plan];
    const f = (id, label, val, attrs = "", cls = "") => `<div class="field ${cls}"><label for="${id}">${label}</label><input id="${id}" value="${esc(val ?? "")}" ${attrs}></div>`;
    const sel = (id, label, val, opts, cls = "") => `<div class="field ${cls}"><label for="${id}">${label}</label><select id="${id}">${opts.map(o => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
    const chips = (name, list, on) => `<div class="chips" data-chips="${name}">${list.map(x => `<button type="button" class="chip ${on.includes(x) ? "on" : ""}" aria-pressed="${on.includes(x)}">${esc(x)}</button>`).join("")}</div>`;
    let body = "";
    if (st.step === 0) body = `<h2 style="font-size:34px">Choose your plan</h2><p class="muted" style="margin:8px 0 22px">One price per event. All eight agents and all three automation modes are included.</p>
      <div class="plans">${Object.entries(A.PLANS).map(([k, p]) => `<button type="button" class="plan ${k === st.plan ? "feat" : ""}" data-plan="${k}" style="text-align:left;cursor:pointer;font:inherit">${p.featured ? '<span class="badge primary tag">Most chosen</span>' : ""}<h3>${p.name}</h3><p class="muted small" style="margin:0">${esc(p.blurb)}</p><div class="price">${eur(p.price)} <small>+ VAT</small></div><ul>${p.features.map(x => `<li>${esc(x)}</li>`).join("")}</ul><span class="btn ${k === st.plan ? "btn-primary" : "btn-secondary"}">${k === st.plan ? "Selected" : "Select"}</span></button>`).join("")}</div>`;
    if (st.step === 1) body = `<h2 style="font-size:34px">Your account</h2><p class="muted" style="margin:8px 0 22px">This is who the agency reports to. Daily and final reports go to this email.</p>
      <div class="form-grid">${f("b_name", "Your name", st.name, 'autocomplete="name"')}${f("b_company", "Company (optional)", st.company, 'autocomplete="organization"')}${f("b_email", "Email", st.email, 'type="email" autocomplete="email"')}${f("b_phone", "Phone", st.phone, 'type="tel" autocomplete="tel" placeholder="+371 …"')}${f("b_pass", "Password (at least 10 characters)", st.password, 'type="password" autocomplete="new-password"', "full")}</div>`;
    if (st.step === 2) body = `<h2 style="font-size:34px">The event</h2><p class="muted" style="margin:8px 0 22px">The basics every agent works from. You can change all of it later.</p>
      <div class="form-grid g3">${f("e_name", "Event name", st.ev.name, 'placeholder="e.g. Midsummer Jazz Evening"', "full")}${sel("e_genre", "Type of event", st.ev.genre, ["Concert", "Club night", "Festival (one day)", "Conference", "Theatre or show", "Private or corporate event"])}${f("e_date", "Date", st.ev.date, 'type="date"')}${f("e_cap", "Capacity", st.ev.capacity, `inputmode="numeric"`)}
      ${f("e_doors", "Doors open", st.ev.doors, 'type="time"')}${f("e_end", "Music ends", st.ev.musicEnd, 'type="time"')}${f("e_curfew", "Venue closes", st.ev.curfew, 'type="time"')}
      <div class="field full"><span class="label">Venue</span>${(() => { const v = st.ev.venueId && VENUES.byId(st.ev.venueId); return v
        ? `<div class="card soft" style="padding:14px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="min-width:0;flex:1"><b>${esc(v.name)}</b> ${v.kind === "sample" ? '<span class="badge demo">Sample</span>' : ""}<div class="small muted">${esc(VENUES.TYPES[v.type])} · ${esc(v.area)} · up to ${v.capacity.toLocaleString("en-US")} · ${VENUES.rateText(v)} (${esc(VENUES.rateLabel(v))})</div><div class="tiny muted" style="margin-top:4px">After payment the AI writes the booking request and the venue approves or declines with one click.</div></div><button type="button" class="btn btn-sm btn-secondary" id="pickV">Change</button><button type="button" class="btn btn-sm btn-ghost" id="clearV">Use my own venue</button></div>`
        : `<div class="row"><button type="button" class="btn btn-soft" id="pickV">Choose from ${VENUES.list.length} Riga venues</button><span class="small muted">or type your own below</span></div>`; })()}</div>
      ${f("e_venue", "Venue name", st.ev.venue, 'placeholder="e.g. Old Port Warehouse"' + (st.ev.venueId ? " readonly" : ""))}${f("e_addr", "Address in Riga", st.ev.address, 'placeholder="Street and number"', "")}<div class="field"><label for="e_city">City</label><input id="e_city" value="Riga, Latvia" disabled></div>
      ${f("e_tag", "One-line description", st.ev.tagline, 'placeholder="An open-air evening of live jazz by the river."', "full")}</div>
      <p class="tiny muted" style="margin-top:12px">Your ${plan.name} plan covers up to ${plan.up.toLocaleString("en-US")} guests.</p>`;
    if (st.step === 3) body = `<h2 style="font-size:34px">Audience &amp; tickets</h2><p class="muted" style="margin:8px 0 22px">Who you want in the room and what they pay. The promo and box office agents use this.</p>
      <div class="form-grid">${sel("a_ages", "Main age group", st.aud.ages, ["18 to 25", "20 to 35", "25 to 45", "35 to 60", "All ages"])}${sel("a_tone", "Tone of voice", st.aud.tone, ["Warm, elegant and a little playful", "Bold and energetic", "Calm and premium", "Friendly and family-oriented", "Professional and clear"])}
      <div class="field full"><span class="label">Who you're targeting</span>${chips("segments", ["Students", "Young professionals", "Music lovers", "Families", "Tourists", "Corporate guests", "Locals 40+", "Expats"], st.aud.segments)}</div>
      <div class="field full"><span class="label">Languages for promo and emails</span>${chips("languages", ["English", "Latvian", "Russian"], st.aud.languages)}</div>
      ${f("a_areas", "Where guests come from", st.aud.areas, 'placeholder="Riga, Jūrmala, Sigulda"')}${f("a_int", "Interests (optional)", st.aud.interests, 'placeholder="jazz, wine, design"')}</div>
      <h3 style="margin:28px 0 12px">Ticket prices</h3><div class="form-grid g3">${f("t_ep", "Early bird €", st.tix.earlyPrice, 'inputmode="decimal"')}${f("t_el", "Early bird tickets", st.tix.earlyLimit, 'inputmode="numeric"')}${f("t_rp", "Regular €", st.tix.regularPrice, 'inputmode="decimal"')}${f("t_vp", "VIP €", st.tix.vipPrice, 'inputmode="decimal"')}${f("t_vl", "VIP places", st.tix.vipLimit, 'inputmode="numeric"')}${f("t_se", "Already sold elsewhere", st.tix.soldElsewhere, 'inputmode="numeric"')}</div>
      <h3 style="margin:28px 0 12px">Rough costs (€) and safety</h3><div class="form-grid g4">${f("c_v", "Venue hire", st.cost.venueHire, 'inputmode="numeric"')}${f("c_p", "Production", st.cost.production, 'inputmode="numeric"')}${f("c_s", "Sound and light", st.cost.sound, 'inputmode="numeric"')}${f("c_st", "Staff", st.cost.staff, 'inputmode="numeric"')}${f("c_pr", "Promotion", st.cost.promo, 'inputmode="numeric"')}${f("c_i", "Insurance", st.cost.insurance, 'inputmode="numeric"')}${f("c_o", "Other", st.cost.other, 'inputmode="numeric"')}${f("c_g", "Guards booked", st.cost.guards, 'inputmode="numeric"')}${f("c_l", "Entry lanes", st.cost.lanes, 'inputmode="numeric"')}</div>`;
    if (st.step === 4) body = `<h2 style="font-size:34px">People &amp; contacts</h2><p class="muted" style="margin:8px 0 22px">Who's performing and how to reach them. The Artist Liaison sends contracts and reminders to these addresses.</p>
      <div id="acts">${st.acts.map((a, i) => `<div class="card" style="margin-bottom:12px;padding:18px"><div class="row" style="margin-bottom:10px"><b>Act ${i + 1}</b><span class="spacer"></span>${st.acts.length > 1 ? `<button type="button" class="btn btn-xs btn-secondary" data-delact="${i}">Remove</button>` : ""}</div><div class="form-grid g4">
        ${f("ac_" + i, "Artist / act", a.act)}${f("ap_" + i, "Contact person", a.contact)}${f("am_" + i, "Email", a.email, 'type="email"')}${f("at_" + i, "Phone / WhatsApp", a.phone, 'type="tel"')}${f("af_" + i, "Fee €", a.fee, 'inputmode="numeric"')}${f("as_" + i, "Set starts", a.start, 'type="time"')}${f("ae_" + i, "Set ends", a.end, 'type="time"')}
        <div class="field"><label for="ax_${i}">Contract</label><select id="ax_${i}">${[["draft", "Not sent yet"], ["sent", "Sent, not signed"], ["signed", "Signed"]].map(([v, l]) => `<option value="${v}" ${a.status === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div></div>`).join("")}</div>
      <button type="button" class="btn btn-soft" id="addAct">+ Add another act</button>
      <h3 style="margin:28px 0 12px">Other contacts</h3>${st.contacts.map((c, i) => `<div class="form-grid g4" style="margin-bottom:12px">${f("oc_" + i, c.role, c.name, 'placeholder="Company"')}${f("op_" + i, "Contact person", c.person)}${f("om_" + i, "Email", c.email, 'type="email"')}${f("ot_" + i, "Phone", c.phone, 'type="tel"')}</div>`).join("")}`;
    if (st.step === 5) body = `<h2 style="font-size:34px">How much should the AI decide?</h2><p class="muted" style="margin:8px 0 22px">All three are included. You can switch any time from the top of your dashboard.</p>
      <div class="modes">${["manual", "semi", "full"].map(m => `<button type="button" class="mode ${st.mode === m ? "sel" : ""}" data-pickmode="${m}" style="text-align:left;font:inherit;cursor:pointer"><div class="mi">${m[0].toUpperCase()}</div><h4>${A.MODES[m].label}</h4><p>${esc(A.MODES[m].desc)}</p></button>`).join("")}</div>
      <div class="card" style="margin-top:20px"><div class="stack">
        <label class="switch"><input type="checkbox" id="o_auto" ${st.autoContracts ? "checked" : ""}><span class="track"></span>Let the AI send contract reminders (every 5 days, alert me after 2)</label>
        <label class="switch"><input type="checkbox" id="o_daily" ${st.dailyReport ? "checked" : ""}><span class="track"></span>Email me a daily report (always on in fully automated mode)</label>
        <p class="tiny muted" style="margin:0">The final report with every sale, cost and the profit or loss is always sent on the day of the event.</p></div></div>
      <h3 style="margin:28px 0 6px">Your event's channels</h3><p class="muted small" style="margin:0 0 14px">So the Promo Writer knows your voice and links. The AI never posts for you.</p>
      <div class="form-grid g4">${f("s_ig", "Instagram", st.socials.instagram, 'placeholder="@yourevent"')}${f("s_fb", "Facebook page", st.socials.facebook)}${f("s_tt", "TikTok", st.socials.tiktok, 'placeholder="@yourevent"')}${f("s_web", "Website", st.socials.website)}</div>`;
    if (st.step === 6) { const vat = plan.price * A.VAT, total = plan.price + vat;
      body = `<h2 style="font-size:34px">Payment</h2><p class="muted" style="margin:8px 0 22px">Last step. Your dashboard and ticket shop open right after.</p>
      <div class="grid g-side"><div class="card"><div id="payBox"></div></div>
      <div class="card soft"><h4>Order summary</h4><div class="list-item"><div class="body"><b>${plan.name} plan</b><p>${esc(st.ev.name)} · ${esc(nice(st.ev.date))}</p></div><b>${eur2(plan.price)}</b></div>
        <div class="list-item"><div class="body"><b>VAT 21%</b><p>Latvian standard rate</p></div><b>${eur2(vat)}</b></div><div class="list-item"><div class="body"><b>Total today</b></div><b style="font-size:20px">${eur2(total)}</b></div>
        <p class="tiny muted" style="margin:10px 0 0">Mode: ${A.MODES[st.mode].label}. ${st.acts.filter(a => a.act).length} acts, ${st.contacts.filter(c => c.name).length} other contacts.</p></div></div>`; }
    $("#view").innerHTML = `<header class="nav scrolled"><div class="wrap"><a class="brand" href="index.html"><span class="mark">A</span><span>AARON<small>Set up your event</small></span></a><span class="spacer"></span><a class="btn btn-ghost" href="#/login">Log in</a></div></header>
      <div class="wrap" style="padding-top:34px;padding-bottom:80px;max-width:1080px">
        <div class="stepper" aria-label="Progress">${STEPS.map((s, i) => `<span class="${i === st.step ? "on" : i < st.step ? "done" : ""}"><i>${i < st.step ? "✓" : i + 1}</i>${s}</span>`).join("")}</div>
        ${st.step === 6 ? body : ""}<form id="bf" novalidate>${st.step === 6 ? "" : body}<div class="msg bad" id="bmsg" role="alert" style="margin-top:16px"></div>
          <div class="row" style="margin-top:10px">${st.step > 0 ? '<button type="button" class="btn btn-secondary btn-lg" id="back">Back</button>' : '<a class="btn btn-secondary btn-lg" href="index.html#pricing">Cancel</a>'}<span class="spacer"></span>${st.step < 6 ? '<button class="btn btn-primary btn-lg" type="submit">Continue <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m9 6 6 6-6 6"/></svg></button>' : ""}</div></form></div>`;
    window.scrollTo(0, 0);
    // interactions
    $$("[data-plan]").forEach(b => b.addEventListener("click", () => { st.plan = b.dataset.plan; B.set(st); viewBuy(); }));
    $$("[data-pickmode]").forEach(b => b.addEventListener("click", () => { collect(st); st.mode = b.dataset.pickmode; if (st.mode === "full") st.dailyReport = true; B.set(st); viewBuy(); }));
    $$("[data-chips]").forEach(g => $$(".chip", g).forEach(c => c.addEventListener("click", () => { c.classList.toggle("on"); c.setAttribute("aria-pressed", c.classList.contains("on")); })));
    $("#addAct")?.addEventListener("click", () => { collect(st); if (st.acts.length >= 8) return; const last = st.acts.at(-1); st.acts.push({ act: "", contact: "", email: "", phone: "", fee: 0, start: last?.end || "21:00", end: "", status: "draft" }); B.set(st); viewBuy(); });
    $$("[data-delact]").forEach(b => b.addEventListener("click", () => { collect(st); st.acts.splice(+b.dataset.delact, 1); B.set(st); viewBuy(); }));
    $("#back")?.addEventListener("click", () => { collect(st); st.step--; B.set(st); viewBuy(); });
    $("#pickV")?.addEventListener("click", () => { collect(st); P.venuePicker({ cap: st.ev.capacity, current: st.ev.venueId, onPick: v => { prefillVenue(st, v); B.set(st); A.closeModal(); viewBuy(); A.toast("Venue chosen", v.name); } }); });
    $("#clearV")?.addEventListener("click", () => { collect(st); st.ev.venueId = ""; st.ev.venue = ""; st.ev.address = ""; B.set(st); viewBuy(); });
    $("#bf").addEventListener("submit", async e => {
      e.preventDefault(); collect(st);
      const err = await validate(st); if (err) { $("#bmsg").textContent = err; return; }
      st.step++; B.set(st); viewBuy();
    });
    if (st.step === 6) A.paymentForm($("#payBox"), { amount: plan.price * (1 + A.VAT), label: "Pay", payer: st.name, onPaid: info => createAccount(st, info) });
  }
  const num = (id, d = 0) => { const v = Number(String($("#" + id)?.value ?? d).replace(",", ".")); return isFinite(v) && v >= 0 ? v : d; };
  const val = id => String($("#" + id)?.value ?? "").trim();
  function collect(st) {
    if (st.step === 1) Object.assign(st, { name: val("b_name"), company: val("b_company"), email: val("b_email").toLowerCase(), phone: val("b_phone"), password: $("#b_pass").value });
    if (st.step === 2) st.ev = { name: val("e_name"), genre: val("e_genre"), date: val("e_date"), capacity: Math.round(num("e_cap", 0)), doors: val("e_doors"), musicEnd: val("e_end"), curfew: val("e_curfew"), venue: val("e_venue"), venueId: st.ev.venueId || "", address: val("e_addr"), tagline: val("e_tag") };
    if (st.step === 3) {
      const ch = n => $$(`[data-chips="${n}"] .chip.on`).map(c => c.textContent);
      st.aud = { ages: val("a_ages"), tone: val("a_tone"), segments: ch("segments"), languages: ch("languages"), areas: val("a_areas"), interests: val("a_int") };
      st.tix = { earlyPrice: num("t_ep"), earlyLimit: Math.round(num("t_el")), regularPrice: num("t_rp"), vipPrice: num("t_vp"), vipLimit: Math.round(num("t_vl")), soldElsewhere: Math.round(num("t_se")) };
      st.cost = { venueHire: num("c_v"), production: num("c_p"), sound: num("c_s"), staff: num("c_st"), promo: num("c_pr"), insurance: num("c_i"), other: num("c_o"), guards: Math.round(num("c_g")), lanes: Math.max(1, Math.round(num("c_l", 1))) };
    }
    if (st.step === 4) {
      st.acts = st.acts.map((a, i) => ({ act: val("ac_" + i), contact: val("ap_" + i), email: val("am_" + i).toLowerCase(), phone: val("at_" + i), fee: Math.round(num("af_" + i)), start: val("as_" + i), end: val("ae_" + i), status: val("ax_" + i) || "draft" }));
      st.contacts = st.contacts.map((c, i) => ({ ...c, name: val("oc_" + i), person: val("op_" + i), email: val("om_" + i).toLowerCase(), phone: val("ot_" + i) }));
    }
    if (st.step === 5) { st.autoContracts = $("#o_auto").checked; st.dailyReport = $("#o_daily").checked || st.mode === "full"; st.socials = { instagram: val("s_ig"), facebook: val("s_fb"), tiktok: val("s_tt"), website: val("s_web") }; }
    B.set(st);
  }
  const emailOk = e => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e);
  async function validate(st) {
    if (st.step === 1) { if (st.name.length < 2) return "Please add your name."; if (!emailOk(st.email)) return "Please add a valid email."; { const pi = A.passIssue(st.password); if (pi) return "Password: " + pi; }
      if (A.customers().some(c => (c.email || "").toLowerCase() === st.email)) return "There's already an account with this email. Log in instead."; }
    if (st.step === 2) { const E = st.ev, p = A.PLANS[st.plan];
      if (E.name.length < 3) return "Give your event a name."; if (!E.venue) return "Add the venue."; if (!/^\d{4}-\d{2}-\d{2}$/.test(E.date) || E.date <= A.isoToday()) return "Pick a date in the future.";
      if (!(E.capacity >= 20)) return "Capacity should be at least 20."; { const v = E.venueId && VENUES.byId(E.venueId); if (v && E.capacity > v.capacity) return `${v.name} holds up to ${v.capacity.toLocaleString("en-US")} guests. Lower the capacity or choose a bigger venue.`; } if (E.capacity > p.up) return `The ${p.name} plan covers up to ${p.up.toLocaleString("en-US")} guests. Go back and choose a bigger plan, or lower the capacity.`;
      if (![E.doors, E.musicEnd, E.curfew].every(t => /^\d{2}:\d{2}$/.test(t))) return "Add doors, music end and closing times."; }
    if (st.step === 3) { if (!st.aud.segments.length) return "Pick at least one audience group."; if (!st.aud.languages.length) return "Pick at least one language."; if (!(st.tix.regularPrice > 0)) return "Set a Regular ticket price."; }
    if (st.step === 4) { const acts = st.acts.filter(a => a.act); if (!acts.length) return "Add at least one act.";
      for (const a of acts) { if (a.email && !emailOk(a.email)) return `Check the email for ${a.act}.`; if (!/^\d{2}:\d{2}$/.test(a.start) || !/^\d{2}:\d{2}$/.test(a.end)) return `Add set times for ${a.act}.`; if (a.status !== "signed" && !a.email) return `Add an email for ${a.act} so the contract can be sent and chased.`; } }
    return "";
  }
  async function createAccount(st, pay) {
    const id = A.uid("c");
    const cust = { id, username: "", name: st.name, email: st.email, company: st.company, phone: st.phone, plan: st.plan, created: A.isoToday(), passHash: await A.hashPass(st.password), paid: { method: pay.method, amount: A.PLANS[st.plan].price * (1 + A.VAT), at: pay.paidAt } };
    const f = { plan: st.plan, mode: st.mode, ...st.ev, ...st.aud, ...st.tix, ...st.cost, soldElsewhere: st.tix.soldElsewhere, acts: st.acts, contacts: st.contacts, autoContracts: st.autoContracts, dailyReport: st.dailyReport, socials: st.socials };
    const ws = A.buildWorkspace(f, cust); cust.wsId = ws.id;
    A.saveCustomers([...A.customers(), cust]); A.saveWs(ws, { sync: false });
    sessionStorage.removeItem("aaron-buy");
    A.session.set({ role: "customer", customerId: id, name: cust.name, user: cust.email });
    if (st.ev.venueId && VENUES.byId(st.ev.venueId)) { try { await A.requestVenue(ws, st.ev.venueId, { quiet: true }); } catch (e) {} }
    A.toast("Payment received (demo)", `${pay.method}. Your agents are starting on ${ws.event.event.name}${st.ev.venueId ? ", and the booking request is with the venue" : ""}.`, 6000);
    P.ws = null; location.hash = "#/c";
  }

  /* ---------- customer home: attention centre ---------- */
  P.alertHTML = (a, i) => {
    const icon = { urgent: "!", approve: "✓", warn: "•", info: "i" }[a.level];
    const area = { contracts: "contracts", approvals: "producer", safety: "safety", box: "tickets", budget: "budget", venue: "venue" }[a.area] || "";
    const btns = a.level === "approve" && a.id ? `<button class="btn btn-sm btn-primary" data-ap-ok="${a.id}">Approve</button><button class="btn btn-sm btn-secondary" data-ap-view="${a.id}">View</button>` : area ? `<a class="btn btn-sm ${a.level === "urgent" ? "btn-danger" : "btn-secondary"}" href="#/c/${area}">${a.level === "urgent" ? "Act now" : "Open"}</a>` : "";
    return `<div class="alert ${a.level}"><span class="dot">${icon}</span><div><h4>${esc(a.title)}</h4><p>${esc(a.text)}</p></div><div class="row act" style="gap:8px">${btns}</div></div>`;
  };
  P.bindApprovals = () => {
    $$("[data-ap-ok]").forEach(b => b.addEventListener("click", async () => { b.disabled = true; await A.approve(P.ws, b.dataset.apOk, true); A.toast("Approved", "Sent."); P.save(); }));
    $$("[data-ap-no]").forEach(b => b.addEventListener("click", async () => { await A.approve(P.ws, b.dataset.apNo, false); P.save(); }));
    $$("[data-ap-view]").forEach(b => b.addEventListener("click", () => {
      const ap = P.ws.approvals.find(a => a.id === b.dataset.apView); if (!ap) return;
      A.modal(ap.title, `<div class="field"><label>To</label><input id="apTo" value="${esc(ap.to || "")}"></div><div class="field" style="margin-top:12px"><label>Subject</label><input id="apSub" value="${esc(ap.subject || "")}"></div><div class="field" style="margin-top:12px"><label>Message</label><textarea id="apBody" style="min-height:220px">${esc(ap.body || "")}</textarea></div>`,
        { actions: `<button class="btn btn-secondary" id="apNo">Decline</button><button class="btn btn-primary" id="apYes">Approve and send</button>`, onOpen: v => {
          v.querySelector("#apYes").addEventListener("click", async () => { ap.to = v.querySelector("#apTo").value.trim(); ap.subject = v.querySelector("#apSub").value; ap.body = v.querySelector("#apBody").value; await A.approve(P.ws, ap.id, true); A.closeModal(); A.toast("Approved and sent", ap.to); P.save(); });
          v.querySelector("#apNo").addEventListener("click", async () => { await A.approve(P.ws, ap.id, false); A.closeModal(); P.save(); }); } });
    }));
  };
  function viewHome() {
    const ws = P.ws, R = P.R, E = ws.event.event, T = R?.T, Bu = R?.Bu, att = P.attention(), today = A.today(ws), daysTo = A.days(today, E.date);
    const hr = new Date().getHours(), hi = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const profit = Bu ? Bu.profitProj : 0;
    const activity = ws.activity.slice(0, 8), out = ws.outbox.slice(0, 5);
    const welcome = ws.activity.length <= 2 && ws.orders.length === 0;
    P.shell("home", `${hi}, <span class="it">${esc(ws.customer.name.split(" ")[0])}</span>`, "",
      `${welcome ? `<div class="callout ok" style="margin-bottom:18px"><b>You're all set.</b> Your ticket shop is live at <a href="tickets.html?e=${encodeURIComponent(ws.id)}" target="_blank" rel="noopener">${esc(A.shopUrl(ws.id))}</a>. The agents run every time you open the dashboard${ws.cloud ? ", and every morning through Google" : ""}. Start with Contracts &amp; riders to send your first contract.</div>` : ""}
      <div class="grid g4" data-w="kpis">
        <div class="kpi accent"><div class="k">Days to go</div><div class="v">${daysTo >= 0 ? daysTo : "Done"}</div><div class="n">${esc(niceLong(E.date))}</div></div>
        <div class="kpi"><div class="row" style="gap:14px;flex-wrap:nowrap">${A.ring(T?.pct, 58, 6)}<div><div class="k">Tickets sold</div><div class="v" style="font-size:26px">${T ? T.sold + " / " + T.cap : "—"}</div></div></div></div>
        <div class="kpi"><div class="k">Ticket revenue</div><div class="v">${eur(T?.revenue)}</div><div class="n">Sell-out forecast: ${T?.selloutDate ? nice(T.selloutDate) : "not yet"}</div></div>
        <div class="kpi"><div class="k">Forecast ${profit >= 0 ? "profit" : "loss"}</div><div class="v" style="color:${profit >= 0 ? "var(--ok)" : "var(--bad)"}">${eur(Math.abs(profit))}</div><div class="n">Break-even: ${Bu ? (Bu.gapToBreakEven <= 0 ? "reached" : nice(Bu.beDate)) : "—"}</div></div>
      </div>
      <div class="grid g-side" style="margin-top:20px">
        <div class="card lift"><div class="card-head"><h3>Needs your attention</h3>${att.length ? `<span class="badge ${att.some(a => a.level === "urgent") ? "bad" : "warn"}">${att.length} item${att.length === 1 ? "" : "s"}</span>` : '<span class="badge ok">All clear</span>'}</div>
          ${att.length ? att.slice(0, 7).map(P.alertHTML).join("") + (att.length > 7 ? `<p class="small muted" style="margin:12px 0 0">and ${att.length - 7} more</p>` : "") : `<div class="empty">Nothing needs you right now. The agents will tell you when something does.</div>`}</div>
        <div class="stack">
          <div class="card" data-w="auto"><div class="card-head"><h4>Automation: ${esc(A.MODES[ws.mode].label)}</h4><a class="btn btn-xs btn-ghost" href="#/c/settings">Change</a></div><p class="small muted" style="margin:0">${esc(A.MODES[ws.mode].desc)}</p>
            <div class="row" style="margin-top:14px"><button class="btn btn-sm btn-primary" id="runNow">Run the agents now</button><button class="btn btn-sm btn-secondary" id="ffwd" title="For demos: move the dashboard's clock forward to see reminders, escalations and reports happen">Simulate +5 days</button>${ws.clockOffset ? '<button class="btn btn-sm btn-ghost" id="resetClock">Back to today</button>' : ""}</div></div>
          ${(() => { const bk = ws.venueBooking; if (!bk) return `<div class="card" data-w="venue"><div class="card-head"><h4>Venue</h4><span class="badge">Not booked via AARON</span></div><p class="small muted" style="margin:0 0 12px">${esc(E.venue)}. Want the AI to request a Riga club, bar, pub or open-air space for you?</p><a class="btn btn-sm btn-secondary" href="#/c/venue">Choose a venue</a></div>`;
            const b = { pending: ["warn", "Waiting for the venue"], approved: ["ok", "Approved"], declined: ["bad", "Declined"] }[bk.status] || ["", bk.status];
            return `<div class="card" data-w="venue"><div class="card-head"><h4>Venue booking</h4><span class="badge ${b[0]}"><i></i>${b[1]}</span></div><p class="small" style="margin:0 0 12px"><b>${esc(bk.venueName)}</b><span class="muted"> · requested ${esc(bk.at)}</span></p><div class="row">${bk.status === "pending" ? `<a class="btn btn-xs btn-soft" href="venue-reply.html#${encodeURIComponent(bk.token)}" target="_blank" rel="noopener">Open as the venue (demo) ↗</a>` : ""}<a class="btn btn-xs btn-secondary" href="#/c/venue">Details</a></div></div>`; })()}
          <div class="card" data-w="shop"><div class="card-head"><h4>Your ticket shop</h4><span class="badge ok"><i></i>Live</span></div><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div class="qr" id="homeQr"></div><div class="small" style="min-width:0"><p class="muted" style="margin:0 0 10px;word-break:break-all">${esc(A.shopUrl(ws.id))}</p><div class="row"><a class="btn btn-xs btn-soft" target="_blank" rel="noopener" href="tickets.html?e=${encodeURIComponent(ws.id)}">Open</a><button class="btn btn-xs btn-secondary" id="copyShop">Copy link</button></div></div></div></div>
          <div class="card" data-w="update"><div class="card-head"><h4>Need an update now?</h4></div><p class="small muted" style="margin:0 0 12px">Get a fresh report at <b>${esc(ws.customer.email)}</b> straight away. Your daily email still comes every morning.</p><button class="btn btn-sm btn-primary" id="mailNow">Email me an update</button></div>
        </div></div>
      <div class="grid g2" style="margin-top:20px" data-w="activity">
        <div class="card"><div class="card-head"><h4>What the agents did</h4><a class="btn btn-xs btn-ghost" href="#/c/producer">All activity</a></div>${activity.length ? activity.map(a => `<div class="list-item"><div class="ic">${a.level === "urgent" ? "⚠" : "✦"}</div><div class="body"><b>${esc(a.agent)}</b><p>${esc(a.text)}</p></div><span class="tiny faint" style="white-space:nowrap">${esc(a.at.slice(5))}</span></div>`).join("") : '<div class="empty">Nothing yet.</div>'}</div>
        <div class="card"><div class="card-head"><h4>Messages</h4><a class="btn btn-xs btn-ghost" href="#/c/producer">Outbox</a></div>${out.length ? out.map(m => `<div class="list-item"><div class="ic">✉</div><div class="body"><b>${esc(m.subject)}</b><p>To ${esc(m.to || "—")} · ${esc(m.at)}</p></div>${P.msgBadge(m.status)}</div>`).join("") : '<div class="empty">No messages yet. Reminders, pitches and reports will show here.</div>'}</div>
      </div>`);
    A.qr($("#homeQr"), A.shopUrl(ws.id), 92);
    $("#copyShop").addEventListener("click", () => A.copy(A.shopUrl(ws.id), "Shop link copied"));
    $("#runNow").addEventListener("click", async () => { const r = await A.runAutomation(ws); if (r.skipped) A.toast("Google runs your agents", "Cloud automation is on, so the agents run every morning on Google."); else if (!r.sent && !r.drafted && !r.approvals && !r.log.length) A.toast("All up to date", "Nothing was due today."); P.save(); });
    $("#ffwd").addEventListener("click", async () => { ws.clockOffset = (ws.clockOffset || 0) + 5; A.log(ws, "Event Producer", `Demo: the clock moved forward to ${A.today(ws)}.`); await A.runAutomation(ws); P.save(); });
    $("#resetClock")?.addEventListener("click", () => { ws.clockOffset = 0; P.save(); });
    // "Email me an update": an instant report to the customer's registered email, on top of the daily one
    $("#mailNow").addEventListener("click", async e => {
      const b = e.currentTarget, today = A.today(ws); let rep;
      try { rep = AUTO.dailyReport(ws, P.R, today, ws.activity.filter(x => x.day === today).map(x => ({ agent: x.agent, text: x.text }))); } catch (err) { rep = { subject: E.name + ": update", body: "Your event is set up. The agents will report as soon as there is news." }; }
      b.disabled = true; const label = b.textContent; b.textContent = "Sending…";
      const r = A.bridgeReady() ? await A.bridge({ action: "report", id: ws.id, wsKey: A.cloudKey(ws), workspace: ws }) : { ok: false, skipped: true };
      b.disabled = false; b.textContent = label;
      if (r.ok) {
        ws.outbox.unshift({ id: A.uid("msg"), at: A.stamp(), day: today, kind: "report", to: ws.customer.email, subject: "Your update now: " + rep.subject, body: rep.body, status: "sent", note: "Sent because you asked for an update." });
        A.toast("Your update is on its way", r.demoRouted ? "Demo mode: it goes to the agency inbox for now." : ws.customer.email); P.save(); return;
      }
      A.modal(rep.subject, `<p class="small muted" style="margin:0 0 10px">${esc(r.skipped ? "Email isn't connected in this browser yet, so here is your update right away." : "We couldn't email it just now (" + (r.error || "no answer") + "). Here it is instead.")}</p><pre>${esc(rep.body)}</pre>`);
    });
    P.bindApprovals();
  }
  P.msgBadge = s => ({ sent: '<span class="badge ok">Sent</span>', simulated: '<span class="badge info" title="Connect Google to send for real">Simulated</span>', "demo-inbox": '<span class="badge demo" title="Demo mode: delivered to the agency owner\'s own inbox, not to the real recipient">Demo inbox</span>', draft: '<span class="badge warn">Draft</span>', failed: '<span class="badge bad">Failed</span>' }[s] || `<span class="badge">${esc(s)}</span>`);

  /* ---------- settings ---------- */
  function viewSettings() {
    const ws = P.ws, a = ws.automation, c = A.cfg(), cust = P.cust;
    P.shell("settings", "Settings", "Your account, how much the AI decides, and the connections that let it send real email.", `
      <div class="grid g2">
        <div class="card"><h3>Automation mode</h3><p class="small muted">Switch whenever you like. It applies straight away.</p>
          <div class="stack" style="margin-top:14px">${["manual", "semi", "full"].map(m => `<label class="mode ${ws.mode === m ? "sel" : ""}" style="display:flex;gap:14px;align-items:flex-start;padding:16px;cursor:pointer"><input type="radio" name="mode" value="${m}" ${ws.mode === m ? "checked" : ""} style="margin-top:4px;accent-color:var(--primary)"><span><b>${A.MODES[m].label}</b><span class="small muted" style="display:block;margin-top:2px">${esc(A.MODES[m].desc)}</span></span></label>`).join("")}</div></div>
        <div class="card"><h3>What the agents may do</h3><div class="stack" style="margin-top:16px">
          <label class="switch"><input type="checkbox" id="s_c" ${a.contracts.auto ? "checked" : ""}><span class="track"></span>Send contract reminders automatically</label>
          <div class="form-grid"><div class="field"><label for="s_ce">Remind every (days)</label><input id="s_ce" inputmode="numeric" value="${a.contracts.everyDays}"></div><div class="field"><label for="s_cm">Alert me after (reminders)</label><input id="s_cm" inputmode="numeric" value="${a.contracts.maxReminders}"></div></div>
          <label class="switch"><input type="checkbox" id="s_s" ${a.sponsors.auto ? "checked" : ""}><span class="track"></span>Pitch and follow up with sponsors (first pitch needs approval unless fully automated)</label>
          <label class="switch"><input type="checkbox" id="s_d" ${a.dailyReport !== false ? "checked" : ""}><span class="track"></span>Daily report by email (fully automated mode)</label>
          <label class="switch"><input type="checkbox" id="s_f" ${a.finalReport !== false ? "checked" : ""}><span class="track"></span>Final report on the day of the event</label>
          <button class="btn btn-primary" id="saveAuto" style="align-self:flex-start">Save</button></div></div>
        <div class="card"><h3>Account</h3><div class="form-grid" style="margin-top:14px">
          <div class="field"><label for="s_n">Name</label><input id="s_n" value="${esc(ws.customer.name)}"></div><div class="field"><label for="s_co">Company</label><input id="s_co" value="${esc(ws.customer.company || "")}"></div>
          <div class="field"><label for="s_e">Email for reports and alerts</label><input id="s_e" type="email" value="${esc(ws.customer.email)}"></div><div class="field"><label for="s_p">Phone</label><input id="s_p" value="${esc(ws.customer.phone || "")}"></div></div>
          <button class="btn btn-secondary" id="saveAcc" style="margin-top:14px">Save account</button></div>
        <div class="card"><h3>Plan &amp; billing</h3><div class="list-item"><div class="body"><b>${esc(A.PLANS[ws.plan].name)} plan</b><p>${eur(A.PLANS[ws.plan].price)} + VAT per event · up to ${A.PLANS[ws.plan].up.toLocaleString("en-US")} guests</p></div><span class="badge ok">Paid</span></div>
          <div class="list-item"><div class="body"><b>Paid with</b><p>${esc(cust.paid?.method || "—")} · ${esc(String(cust.paid?.at || "").slice(0, 10))}</p></div><b>${eur2(cust.paid?.amount || 0)}</b></div>
          <button class="btn btn-secondary btn-sm" id="invoice" style="margin-top:10px">Download invoice</button></div>
      </div>
      <div class="card" style="margin-top:20px"><h3>Connections</h3><p class="small muted">With a Gemini key the agents write with live AI; without one they use well-tested templates. Your key is kept only for this browser tab and is forgotten when you close it. With the agency's Google Apps Script backend, messages send from Gmail and orders land in the Google Sheet. The backend's admin secret never goes into the browser.</p>
        <div class="form-grid" style="margin-top:14px"><div class="field"><label for="k1">Gemini API key (this tab only)</label><input id="k1" type="password" autocomplete="off" value="${esc(A.sessionKey.get())}" placeholder="AQ.… or AIza…"></div>
          <div class="field"><label for="k2">Google Apps Script web app URL</label><input id="k2" autocomplete="off" value="${esc(c.url || "")}" placeholder="https://script.google.com/macros/s/…/exec"></div>
          <div class="field full"><label for="k4">Google Sheet link (optional)</label><input id="k4" autocomplete="off" value="${esc(c.sheet || "")}"></div></div>
        <label class="switch" style="margin-top:16px"><input type="checkbox" id="cloud" ${ws.cloud ? "checked" : ""}><span class="track"></span>Cloud automation: let Google run the agents every morning, even when no one opens the dashboard</label>
        <div class="row" style="margin-top:16px"><button class="btn btn-primary" id="kSave">Save &amp; test</button><button class="btn btn-secondary" id="kForget">Forget on this device</button><span class="msg" id="kMsg" role="status"></span></div></div>
      <div class="grid g2" style="margin-top:20px">
        ${cust.demo ? "" : `<div class="card"><h3>Change password</h3><form id="pwf" class="stack" style="margin-top:14px" novalidate><div class="field"><label for="pw0">Current password</label><input id="pw0" type="password" autocomplete="current-password"></div><div class="field"><label for="pw1">New password (at least 10 characters)</label><input id="pw1" type="password" autocomplete="new-password"></div><div class="msg bad" id="pwm" role="alert"></div><button class="btn btn-secondary" type="submit" style="align-self:flex-start">Change password</button></form></div>`}
        <div class="card"><h3>Your data</h3><p class="small muted">Everything for this account lives in this browser: the event, orders, messages and your login. Download a copy, or delete it all from this device.</p><div class="row" style="margin-top:12px"><button class="btn btn-secondary btn-sm" id="exportMe">Download my data</button>${cust.demo ? "" : '<button class="btn btn-danger btn-sm" id="deleteMe">Delete my account</button>'}</div></div></div>
      ${cust.demo ? `<div class="card" style="margin-top:20px"><h3>Demo data</h3><p class="small muted">Put the example event back the way it started (orders, reminders, approvals).</p><button class="btn btn-danger btn-sm" id="resetDemo">Reset the example</button></div>` : ""}`);
    $$('input[name=mode]').forEach(r => r.addEventListener("change", () => { ws.mode = r.value; A.log(ws, "Event Producer", `Automation mode changed to ${A.MODES[r.value].label}.`); A.toast("Mode: " + A.MODES[r.value].label, A.MODES[r.value].short); P.save(); }));
    $("#saveAuto").addEventListener("click", () => { a.contracts.auto = $("#s_c").checked; a.contracts.everyDays = Math.max(1, num("s_ce", 5)); a.contracts.maxReminders = Math.max(1, num("s_cm", 2)); a.sponsors.auto = $("#s_s").checked; a.dailyReport = $("#s_d").checked; a.finalReport = $("#s_f").checked; A.toast("Saved"); P.save(); });
    $("#saveAcc").addEventListener("click", () => { const e = $("#s_e").value.trim(); if (!emailOk(e)) { A.toast("Check the email"); return; } Object.assign(ws.customer, { name: $("#s_n").value.trim() || ws.customer.name, company: $("#s_co").value.trim(), email: e, phone: $("#s_p").value.trim() });
      const list = A.customers(); const me = list.find(x => x.id === cust.id); if (me) { me.name = ws.customer.name; me.email = me.demo ? me.email : e; me.company = ws.customer.company; A.saveCustomers(list); } A.toast("Account saved"); P.save(); });
    $("#invoice").addEventListener("click", () => { const p = A.PLANS[ws.plan]; A.download(`AARON-invoice-${ws.id}.txt`, `AARON · AI event production agency · Riga, Latvia\nINVOICE (prototype)\n\nBilled to: ${ws.customer.name}${ws.customer.company ? ", " + ws.customer.company : ""}\nEmail: ${ws.customer.email}\nDate: ${String(cust.paid?.at || "").slice(0, 10)}\n\n${p.name} plan for ${ws.event.event.name}   ${eur2(p.price)}\nVAT 21%   ${eur2(p.price * A.VAT)}\nTotal   ${eur2(p.price * (1 + A.VAT))}\n\nPaid with ${cust.paid?.method || "—"}. This is a prototype invoice; no money was taken.\n`); });
    $("#cloud").addEventListener("change", e => { ws.cloud = e.target.checked; if (ws.cloud && !A.bridgeReady()) { A.toast("Connect Google first", "Add the web app URL, then save."); e.target.checked = ws.cloud = false; return; } A.saveWs(ws); if (ws.cloud) A.toast("Cloud automation on", "Google will run your agents every morning."); });
    $("#kSave").addEventListener("click", async () => {
      const key = $("#k1").value.trim(), cfg = { url: $("#k2").value.trim(), sheet: $("#k4").value.trim() };
      if (cfg.url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.url)) { $("#kMsg").textContent = "The web app URL should look like https://script.google.com/macros/s/…/exec"; return; }
      A.setCfg(cfg); A.sessionKey.set(key); $("#kMsg").innerHTML = '<span class="loader"></span> Testing…'; const parts = [];
      if (key) { try { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } }); parts.push(r.ok ? "Gemini ✓" : "Gemini key not accepted ✕"); } catch (e) { parts.push("Gemini not reachable ✕"); } }
      if (cfg.url) { const r = await A.bridge({ action: "ping" }); parts.push(r.ok ? `Google ✓ (${r.version ? "backend v" + r.version : "old backend: update Code.gs"})` : "Google: " + r.error); }
      $("#kMsg").textContent = parts.join(" · ") || "Saved.";
    });
    $("#kForget").addEventListener("click", () => { A.store.del("aaron-agency-connect"); A.sessionKey.set(""); P.save(); });
    $("#pwf")?.addEventListener("submit", async e => {
      e.preventDefault(); const list = A.customers(), me = list.find(x => x.id === cust.id), m = $("#pwm"); m.textContent = "";
      if (!me || !(await A.checkPass($("#pw0").value, me.passHash, me.id))) { m.textContent = "The current password isn't right."; return; }
      const issue = A.passIssue($("#pw1").value); if (issue) { m.textContent = issue; return; }
      me.passHash = await A.hashPass($("#pw1").value); A.saveCustomers(list); $("#pw0").value = $("#pw1").value = ""; A.toast("Password changed");
    });
    $("#exportMe").addEventListener("click", () => A.download(`AARON-${ws.id}-data.json`, JSON.stringify({ account: { ...cust, passHash: undefined }, workspace: ws }, null, 2), "application/json"));
    $("#deleteMe")?.addEventListener("click", () => A.modal("Delete your account?", `<p>This removes ${esc(ws.event.event.name)}, its orders, messages and your login from this browser. It can't be undone.</p><div class="field"><label for="delc">Type DELETE to confirm</label><input id="delc" autocomplete="off"></div>`,
      { actions: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn btn-danger" id="delGo">Delete everything</button>', onOpen: v => v.querySelector("#delGo").addEventListener("click", () => {
        if (v.querySelector("#delc").value.trim() !== "DELETE") { v.querySelector("#delc").focus(); return; }
        A.saveCustomers(A.customers().filter(x => x.id !== cust.id)); A.store.del(A.wsKey(ws.id));
        A.store.set("aaron-venue-inbox", A.venueInbox().filter(x => x.wsId !== ws.id)); A.closeModal(); A.session.clear(); P.ws = null; A.toast("Account deleted", "Everything was removed from this browser."); location.hash = "#/login";
      }) }));
    $("#resetDemo")?.addEventListener("click", async () => { A.store.set("aaron-seeded-v4", false); A.store.del(A.wsKey("northern-lights")); await A.ensureSeed(); P.ws = null; P.autoRanFor = null; A.toast("Example reset"); route(); });
  }

  /* ---------- admin ---------- */
  function adminShell(active, title, intro, body) {
    const NAVA = window.OWNERUI ? OWNERUI.NAV : [["", "◆", "Overview"], ["customers", "☺", "Customers"], ["orders", "€", "Orders"], ["automation", "✉", "Automation log"], ["integrations", "⚙", "Integrations"], ["how", "◇", "How it works"]];
    $("#view").innerHTML = `<div class="app"><aside class="side"><div class="top"><a class="brand" href="#/a"><span class="mark">A</span><span>AARON<small>Owner console</small></span></a></div>
      <nav aria-label="Admin">${NAVA.map(([k, n, l]) => `<a href="#/a${k ? "/" + k : ""}" class="${k === active ? "on" : ""}"><span class="n">${n}</span>${l}</a>`).join("")}<div class="grp">Public</div><a href="index.html"><span class="n">↗</span>Website</a><a href="https://github.com/aaronsebast/aaron-event-agency" target="_blank" rel="noopener"><span class="n">↗</span>GitHub</a></nav>
      <div class="me"><div class="av">A</div><div><b>Aaron · owner</b><small>Full control</small></div><a class="icon-btn" href="#/logout" title="Sign out" aria-label="Sign out">⎋</a></div></aside>
      <div class="main"><div class="mob-nav">${NAVA.map(([k, n, l]) => `<a href="#/a${k ? "/" + k : ""}" class="${k === active ? "on" : ""}">${l}</a>`).join("")}<a href="#/logout">Sign out</a></div>
      <div class="topbar"><div class="in"><div><div class="crumb">Owner console</div><h1>${title}</h1></div><span class="spacer"></span><span class="badge ${A.bridgeReady() ? "ok" : ""}"><i></i>Google ${A.bridgeReady() ? "connected" : "not connected"}</span><span class="badge ${A.aiMode() !== "template" ? "ok" : ""}"><i></i>AI: ${{ gemini: "Gemini (this tab)", backend: "via backend", template: "templates" }[A.aiMode()]}</span></div></div>
      <div class="content">${intro ? `<div class="page-intro"><p style="margin:0">${intro}</p></div>` : ""}${body}</div></div></div>`;
    window.scrollTo(0, 0);
  }
  function allWs() { return A.customers().map(c => ({ c, ws: A.getWs(c.wsId) })).filter(x => x.ws); }
  function viewAdmin(page, arg) {
    const rows = allWs();
    if (page === "view") { A.session.viewAs(arg); P.ws = null; location.hash = "#/c"; return; }
    if (!page) {
      const orders = rows.flatMap(x => x.ws.orders), out = rows.flatMap(x => x.ws.outbox.map(m => ({ ...m, ev: x.ws.event.event.name })));
      const gmv = orders.filter(o => o.status === "paid").reduce((a, o) => a + o.total, 0), plans = rows.reduce((a, x) => a + (x.c.paid?.amount || 0), 0);
      const urgent = rows.reduce((a, x) => { const R = A.compute(x.ws); return a + AUTO.attention(x.ws, R, A.today(x.ws)).filter(i => i.level === "urgent").length; }, 0);
      const act = rows.flatMap(x => x.ws.activity.map(a => ({ ...a, ev: x.ws.event.event.name }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
      adminShell("", "Agency <span class='it'>overview</span>", "Every customer, event, order and automated message across the agency.", `
        <div class="grid g4"><div class="kpi accent"><div class="k">Customers</div><div class="v">${rows.length}</div><div class="n">${rows.filter(x => !x.c.demo).length} signed up here</div></div>
          <div class="kpi"><div class="k">Plan revenue (demo)</div><div class="v">${eur(plans)}</div><div class="n">incl. VAT</div></div>
          <div class="kpi"><div class="k">Ticket sales via shops</div><div class="v">${eur(gmv)}</div><div class="n">${orders.length} orders</div></div>
          <div class="kpi"><div class="k">Urgent escalations</div><div class="v" style="color:${urgent ? "var(--bad)" : "var(--ok)"}">${urgent}</div><div class="n">${out.filter(m => m.status === "sent").length} sent · ${out.filter(m => m.status === "simulated").length} simulated messages</div></div></div>
        <div class="grid g-side" style="margin-top:20px"><div class="card"><div class="card-head"><h4>Customers</h4><a class="btn btn-xs btn-ghost" href="#/a/customers">All</a></div>${custTable(rows.slice(0, 6))}</div>
          <div class="card"><div class="card-head"><h4>Latest agent activity</h4></div>${act.map(a => `<div class="list-item"><div class="ic">${a.level === "urgent" ? "⚠" : "✦"}</div><div class="body"><b>${esc(a.agent)} · <span class="muted" style="font-weight:500">${esc(a.ev)}</span></b><p>${esc(a.text)}</p></div></div>`).join("") || '<div class="empty">No activity yet.</div>'}</div></div>`);
      return;
    }
    if (page === "customers") { adminShell("customers", "Customers", "Each customer has their own dashboard, ticket shop and automation settings. Open any of them to see exactly what they see.", `<div class="card">${custTable(rows)}</div>`); return; }
    if (page === "orders") {
      const orders = rows.flatMap(x => x.ws.orders.map(o => ({ ...o, ev: x.ws.event.event.name }))).sort((a, b) => b.at.localeCompare(a.at));
      adminShell("orders", "Orders", "Every ticket order from every customer's shop. Payments are simulated in the prototype.", `<div class="table-wrap"><table class="t"><thead><tr><th>Order</th><th>Event</th><th>Buyer</th><th>Tickets</th><th>Method</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>${orders.map(o => `<tr><td><b class="mono">${esc(o.code)}</b><span class="sub">${esc(o.at)}</span></td><td>${esc(o.ev)}</td><td>${esc(o.buyer.name)}<span class="sub">${esc(o.buyer.email)}</span></td><td>${o.items.map(i => i.qty + " × " + esc(i.tier)).join("<br>")}</td><td>${esc(o.method)}</td><td class="num">${eur2(o.total)}</td><td>${o.status === "paid" ? '<span class="badge ok">Paid</span>' : '<span class="badge bad">Refunded</span>'}</td></tr>`).join("") || '<tr><td colspan="7" class="empty">No orders yet.</td></tr>'}</tbody></table></div>`); return;
    }
    if (page === "automation") {
      const out = rows.flatMap(x => x.ws.outbox.map(m => ({ ...m, ev: x.ws.event.event.name }))).sort((a, b) => b.at.localeCompare(a.at));
      adminShell("automation", "Automation log", "Every message the agents sent, drafted or simulated, for every customer.", `<div class="table-wrap"><table class="t"><thead><tr><th>When</th><th>Event</th><th>Type</th><th>To</th><th>Subject</th><th>Status</th></tr></thead><tbody>${out.map(m => `<tr><td class="mono" style="white-space:nowrap">${esc(m.at)}</td><td>${esc(m.ev)}</td><td>${esc(m.kind)}</td><td>${esc(m.to || "—")}</td><td>${esc(m.subject)}</td><td>${P.msgBadge(m.status)}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">No messages yet.</td></tr>'}</tbody></table></div>`); return;
    }
    if (page === "integrations") {
      const c = A.cfg();
      adminShell("integrations", "Integrations", "", `<div class="grid g2">
        <div class="card"><h4>Google Apps Script backend</h4><p class="small muted">Sends email from Gmail, stores orders and messages in the Google Sheet, keeps workspaces in the cloud and runs the agents every morning.</p><div class="row"><span class="badge ${A.bridgeReady() ? "ok" : ""}"><i></i>${A.bridgeReady() ? "Connected in this browser" : "Not connected"}</span><button class="btn btn-sm btn-secondary" id="ping">Test</button></div><p class="msg" id="pingMsg"></p></div>
        <div class="card"><h4>Gemini (AI writing)</h4><p class="small muted">Used for drafts, promo content, pitches, venue requests and the chat assistant. The safest set-up keeps the key in the Apps Script (GEMINI_API_KEY property) so it never reaches a browser. A key typed in Settings lives only in that tab.</p><span class="badge ${A.aiMode() !== "template" ? "ok" : ""}"><i></i>${{ gemini: "Key in this tab", backend: "Through the backend", template: "Templates only" }[A.aiMode()]}</span></div>
        <div class="card"><h4>GitHub Actions</h4><p class="small muted">Runs the eight-agent production check for the example event every morning at 08:00 Riga time and publishes it to the live dashboard.</p><a class="btn btn-sm btn-secondary" href="https://github.com/aaronsebast/aaron-event-agency/actions" target="_blank" rel="noopener">Open runs ↗</a></div>
        <div class="card"><h4>Payments</h4><p class="small muted">Front end only in this prototype: card (Visa, Mastercard, Amex, Maestro), Apple Pay, Google Pay, PayPal and bank link. For launch, connect Stripe or a Baltic provider such as Montonio; the checkout is built so that swap touches one function.</p><span class="badge warn"><i></i>Simulated</span></div></div>
        <div class="card" style="margin-top:20px"><h4>Security in this prototype</h4><p class="small muted">Accounts, sessions and orders live in each visitor's browser. Passwords are PBKDF2-hashed and logins are throttled, but anyone who controls a browser can change what's stored in it. The backend's admin secret is used only by GitHub Actions; public calls are rate-limited and, in demo mode, all mail goes to the owner. See SECURITY.md before launch.</p></div>`);
      $("#ping").addEventListener("click", async () => { const r = await A.bridge({ action: "ping" }); $("#pingMsg").textContent = r.ok ? `Connected: ${r.sheet || "sheet"}${r.version ? " · backend v" + r.version : " · old backend (update Code.gs)"}` : (r.error || "Not connected"); });
      return;
    }
    if (page === "how") {
      adminShell("how", "How it <span class='it'>works</span>", "", `<div class="card"><div style="overflow-x:auto"><svg viewBox="0 0 980 360" style="min-width:760px;width:100%" role="img" aria-label="Architecture">
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8B7DFF"/></marker></defs>
        ${[["Customer buys a plan", "ONBOARDING", 20, 30], ["Ticket buyers", "TICKET SHOP", 20, 150], ["Customer dashboard", "8 MODULES", 20, 270], ["Workspace", "EVENT DATA", 270, 150], ["Code: exact maths", "CORE.JS", 500, 60], ["Automation rules", "MODES · REMINDERS", 500, 150], ["Gemini", "AI WRITING", 500, 240], ["Gmail", "MESSAGES · REPORTS", 760, 40], ["Google Sheet", "ORDERS · LEDGER", 760, 150], ["Daily trigger", "EVERY MORNING", 760, 260]].map(([t, s, x, y]) => `<g><rect x="${x}" y="${y}" width="200" height="62" rx="14" fill="#15151F" stroke="#2E2D40"/><text x="${x + 100}" y="${y + 28}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600" font-size="15" fill="#F2F0FA">${t}</text><text x="${x + 100}" y="${y + 47}" text-anchor="middle" font-family="Inter,sans-serif" font-size="10.5" letter-spacing="1" fill="#9A97B0">${s}</text></g>`).join("")}
        ${[[220, 61, 270, 170], [220, 181, 270, 181], [220, 301, 270, 195], [470, 170, 500, 91], [470, 181, 500, 181], [470, 195, 500, 271], [700, 170, 760, 71], [700, 181, 760, 181], [860, 260, 700, 200]].map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#8B7DFF" stroke-width="1.4" marker-end="url(#ah)"/>`).join("")}
      </svg></div></div>
      <div class="grid g3" style="margin-top:20px"><div class="card"><h4>Code does the maths</h4><p class="small muted">Sales pace, sell-out date, set clashes, guards, queue time, break-even, VAT. Always exact.</p></div><div class="card"><h4>Rules decide the timing</h4><p class="small muted">Reminders every 5 days, an alert after 2, approvals by mode, daily and event-day reports. Tested in code.</p></div><div class="card"><h4>AI writes, people decide</h4><p class="small muted">Gemini drafts the words. The customer chooses how much goes out without them.</p></div></div>`);
      return;
    }
    location.hash = "#/a";
  }
  function custTable(rows) {
    return `<div class="table-wrap"><table class="t"><thead><tr><th>Customer</th><th>Event</th><th>Plan · mode</th><th class="num">Sold</th><th>Needs attention</th><th></th></tr></thead><tbody>${rows.map(({ c, ws }) => { const R = A.compute(ws), att = AUTO.attention(ws, R, A.today(ws)), u = att.filter(a => a.level === "urgent").length;
      return `<tr><td><b>${esc(c.name)}</b>${c.demo ? ' <span class="badge primary">Example</span>' : ""}<span class="sub">${esc(c.email)}</span></td><td>${esc(ws.event.event.name)}<span class="sub">${esc(nice(ws.event.event.date))} · ${esc(ws.event.event.venue)}</span></td><td>${esc(A.PLANS[ws.plan]?.name)}<span class="sub">${esc(A.MODES[ws.mode]?.label)}</span></td><td class="num">${R ? R.T.sold + "/" + R.T.cap : "—"}</td><td>${u ? `<span class="badge bad">${u} urgent</span>` : ""} ${att.length - u ? `<span class="badge warn">${att.length - u}</span>` : u ? "" : '<span class="badge ok">Clear</span>'}</td><td style="white-space:nowrap"><a class="btn btn-xs btn-soft" href="#/a/view/${encodeURIComponent(c.id)}">Open dashboard</a> <a class="btn btn-xs btn-secondary" href="tickets.html?e=${encodeURIComponent(ws.id)}" target="_blank" rel="noopener">Shop</a></td></tr>`; }).join("")}</tbody></table></div>`;
  }
  P.num = num; P.val = val; P.emailOk = emailOk; P.adminShell = adminShell; P.custTable = custTable; P.rerender = route;
})();
