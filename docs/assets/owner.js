/* AARON · owner.html: the owner's private panel. Not linked from the site and not indexed.
   1. All devices: reads the Google Sheet through the Apps Script "owner" action. The backend checks
      the OWNER_PASSPHRASE script property, so the data stays private even though this page is public.
      The passphrase is kept for this tab only (sessionStorage).
   2. This browser: the agency admin portal (app.html#/a), unlocked with the admin passphrase. */
(function () {
  "use strict";
  const SK = "aaron-owner-pass";
  const ss = { get() { try { return sessionStorage.getItem(SK) || ""; } catch (e) { return ""; } }, set(v) { try { v ? sessionStorage.setItem(SK, v) : sessionStorage.removeItem(SK); } catch (e) {} } };
  document.addEventListener("DOMContentLoaded", async () => {
    const { $, esc, eur, eur2 } = A; const root = $("#oroot");
    await A.ensureSeed();
    let tab = "browser", data = null, err = "";
    const table = (head, rows, empty) => `<div class="table-wrap"><table class="t"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${head.length}" class="empty">${esc(empty)}</td></tr>`}</tbody></table></div>`;
    const kpi = (k, v, n, cls = "") => `<div class="kpi ${cls}"><div class="k">${esc(k)}</div><div class="v">${v}</div>${n ? `<div class="n">${esc(n)}</div>` : ""}</div>`;

    async function load(pass) {
      const url = A.cfg().url;
      if (!url) { err = "Add the Apps Script web app URL first."; return; }
      const r = await A.bridge({ action: "owner", passphrase: pass });
      if (r.ok) { data = r; err = ""; ss.set(pass); } else { data = null; err = r.error || "The backend didn't answer."; ss.set(""); }
    }
    const cloudGate = () => `<form class="card" id="og" style="max-width:560px" novalidate><h3>Unlock all-device data</h3>
      <p class="small muted">Reads orders, messages, workspaces and briefs from your Google Sheet. The backend checks your owner passphrase (script property <span class="mono">OWNER_PASSPHRASE</span>); five wrong tries lock it for 15 minutes.</p>
      <div class="stack" style="margin-top:14px"><div class="field"><label for="ou">Apps Script web app URL</label><input id="ou" autocomplete="off" value="${esc(A.cfg().url || "")}" placeholder="https://script.google.com/macros/s/…/exec"></div>
      <div class="field"><label for="op">Owner passphrase</label><input id="op" type="password" autocomplete="current-password"></div>
      <div class="msg bad" role="alert">${esc(err)}</div><button class="btn btn-primary btn-lg" type="submit">Unlock</button></div></form>`;
    const cloudView = d => {
      const paid = d.orders.filter(r => !/refund/i.test(r[8] || "")), revenue = paid.reduce((a, r) => a + (Number(String(r[7]).replace(/[^\d.,-]/g, "").replace(",", ".")) || 0), 0);
      return `<div class="grid g4">${kpi("Orders (last 200)", paid.length, eur2(revenue) + " taken (demo)", "accent")}${kpi("Customer workspaces", d.workspaces.length, d.workspaces.filter(w => /true|yes/i.test(w.cloud)).length + " with cloud automation")}${kpi("Messages logged", d.messages.length, "Mail left today: " + d.quota)}${kpi("Mode", d.demo ? "Demo" : "Live", d.demo ? "All mail goes to you" : "Mail goes to real recipients", d.demo ? "" : "")}</div>
        <div class="row" style="margin:16px 0"><span class="badge ok"><i></i>Backend v${esc(d.version)}</span><span class="badge ${d.ai ? "ok" : ""}"><i></i>Gemini ${d.ai ? "on" : "off"}</span><span class="small muted">Reports go to ${esc(d.to)} · read ${esc(d.at)}</span><span class="spacer"></span><a class="btn btn-sm btn-secondary" href="${esc(d.sheet)}" target="_blank" rel="noopener">Open the Google Sheet ↗</a><button class="btn btn-sm btn-ghost" id="oRe">Refresh</button></div>
        <div class="card"><div class="card-head"><h3>Orders</h3></div>${table(["When", "Event", "Order", "Buyer", "Email", "Tickets", "Payment", "EUR", "Status"], d.orders.slice(0, 60), "No orders yet.")}</div>
        <div class="grid g2" style="margin-top:20px"><div class="card"><div class="card-head"><h3>Customer workspaces</h3></div>${table(["Id", "Updated", "Event", "Customer", "Cloud"], d.workspaces.map(w => [w.id, w.updated, w.event, w.customer, w.cloud]), "No workspaces synced yet.")}</div>
          <div class="card"><div class="card-head"><h3>Daily briefs</h3></div>${table(["Date", "Subject", "Sent"], d.briefs, "No briefs yet.")}</div></div>
        <div class="card" style="margin-top:20px"><div class="card-head"><h3>Messages</h3></div>${table(["When", "Event", "Type", "To", "Subject", "Status"], d.messages.slice(0, 80), "No messages yet.")}</div>
        <div class="card" style="margin-top:20px"><div class="card-head"><h3>Agent ledger</h3></div>${table(["When", "Agent", "Task", "Status"], d.ledger.slice(0, 40), "Nothing logged yet.")}</div>`;
    };
    const loginView = () => `<form class="card" id="ol" style="max-width:520px" novalidate><h3>Owner sign-in</h3>
      <p class="small muted">For AARON only. Customers sign in on the normal login page.</p>
      <div class="stack" style="margin-top:14px"><div class="field"><label for="olu">Username</label><input id="olu" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
      <div class="field"><label for="olp">Password</label><input id="olp" type="password" autocomplete="current-password"></div>
      <label class="switch"><input type="checkbox" id="olk"><span class="track"></span>Keep me signed in on this device</label>
      <div class="msg bad" id="olm" role="alert"></div><button class="btn btn-primary btn-lg" type="submit">Sign in</button></div></form>`;
    const browserView = () => `<div class="card" style="max-width:640px"><h3>Owner console</h3><p class="muted">Events, customers, orders, venues, reports, Trash and your login: everything is editable there.</p>
      <div class="row" style="margin-top:14px"><a class="btn btn-primary btn-lg" href="app.html#/a">Open the owner console</a><a class="btn btn-ghost" href="app.html#/logout">Sign out</a></div></div>`;
    const draw = () => {
      $("#oOut").hidden = !(data || (A.session.get() || {}).role === "admin");
      if (!A.isOwner()) {
        root.innerHTML = `<span class="eyebrow">Private</span><h1 style="font-size:clamp(34px,5vw,64px);margin-top:12px">Owner <span class="it">sign-in</span></h1><p class="lead" style="margin:10px 0 22px">This page isn't linked anywhere on the website.</p>${loginView()}`;
        $("#ol").addEventListener("submit", async e => {
          e.preventDefault(); const lock = A.loginLocked(); if (lock) { $("#olm").textContent = `Too many tries. Wait ${lock} seconds.`; return; }
          const who = await A.ownerLogin($("#olu").value, $("#olp").value);
          if (!who) { $("#olm").textContent = A.loginLocked() ? "Too many tries. Wait a little and try again." : "That username or password isn't right."; return; }
          A.session.set(who, $("#olk").checked); A.audit("Signed in to the owner console."); location.href = "app.html#/a";
        });
        return;
      }
      root.innerHTML = `<span class="eyebrow">Private</span><h1 style="font-size:clamp(34px,5vw,64px);margin-top:12px">Owner <span class="it">panel</span></h1>
        <p class="lead" style="margin:10px 0 22px">Only for you. Nothing here is linked from the website, and every number sits behind a passphrase.</p>
        <div class="seg" role="tablist" style="margin-bottom:20px">${[["browser", "Owner console"], ["cloud", "All devices (Google Sheet)"]].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-pressed="${tab === k}" aria-selected="${tab === k}">${l}</button>`).join("")}</div>
        <div id="obody">${tab === "cloud" ? (data ? cloudView(data) : cloudGate()) : browserView()}</div>`;
      root.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { tab = b.dataset.tab; draw(); }));
      $("#og")?.addEventListener("submit", async e => {
        e.preventDefault(); const url = $("#ou").value.trim();
        if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { err = "The web app URL should look like https://script.google.com/macros/s/…/exec"; draw(); return; }
        A.setCfg({ ...A.cfg(), url }); e.submitter && (e.submitter.disabled = true);
        await load($("#op").value); draw();
      });
      $("#oRe")?.addEventListener("click", async () => { await load(ss.get()); draw(); });
    };
    $("#oOut").addEventListener("click", e => { e.preventDefault(); ss.set(""); data = null; if ((A.session.get() || {}).role === "admin") A.session.clear(); draw(); });
    if (ss.get() && A.cfg().url) await load(ss.get());
    draw();
  });
})();
