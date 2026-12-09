/* AARON · shared engine for the portal, the ticket shop and the admin.
   Data lives in this browser (localStorage) and, when Google is connected, is synced to the
   Apps Script backend, which also runs the same automation rules every morning.
   Needs: core.js (CORE), automation.js (AUTO), seed.js (AARON_SEED), ticketing.js (TICKETS).

   SECURITY, honestly: this is a front-end demo. Passwords are stretched with PBKDF2 and salted,
   sessions are random and expire, failed logins are throttled and the browser never holds the
   backend's master token. But anything kept in one browser can be changed by whoever controls
   that browser, so none of this replaces server-side accounts. See SECURITY.md. */
(function () {
  "use strict";
  const A = window.A = {};

  /* ---------- tiny helpers ---------- */
  A.$ = (s, r = document) => r.querySelector(s);
  A.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  A.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  A.eur = n => "€" + Math.round(Number(n) || 0).toLocaleString("en-US");
  A.eur2 = n => "€" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  A.clone = o => JSON.parse(JSON.stringify(o));
  A.rand = (n = 8) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join(""); };
  A.uid = (p = "id") => p + "-" + A.rand(10);
  A.isoToday = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  A.addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  A.days = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
  A.nice = iso => iso ? new Date(String(iso).slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "—";
  A.niceLong = iso => iso ? new Date(String(iso).slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "—";
  A.stamp = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${A.isoToday()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  A.plain = s => String(s ?? "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*\*/g, "");
  A.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { A.toast("Couldn't save", "Your browser's storage is full or blocked."); return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  /* sessions: the browser only keeps a random session id; who it belongs to lives in a registry
     with an expiry, so editing the stored session object alone no longer makes you admin. */
  const SESS = "aaron-sessions", HOUR = 36e5;
  const reg = () => { const r = A.store.get(SESS, {}); const now = Date.now(); for (const k in r) if (!(r[k].exp > now)) delete r[k]; return r; };
  A.session = {
    get() {
      let sid = null; try { sid = sessionStorage.getItem("aaron-sid") || localStorage.getItem("aaron-sid-keep"); } catch (e) {}
      if (!sid) return null; const r = reg(), s = r[sid]; if (!s) { A.session.clear(); return null; }
      return { ...s.who, viewAs: s.viewAs || null };
    },
    set(who, keep) {
      const sid = A.rand(24), r = reg(); r[sid] = { who: { role: who.role, customerId: who.customerId, name: who.name, user: who.user }, exp: Date.now() + (keep ? 14 * 24 : 8) * HOUR };
      A.store.set(SESS, r); try { sessionStorage.setItem("aaron-sid", sid); if (keep) localStorage.setItem("aaron-sid-keep", sid); else localStorage.removeItem("aaron-sid-keep"); } catch (e) {}
    },
    viewAs(cid) { let sid = null; try { sid = sessionStorage.getItem("aaron-sid") || localStorage.getItem("aaron-sid-keep"); } catch (e) {} const r = reg(); if (sid && r[sid] && r[sid].who.role === "admin") { r[sid].viewAs = cid; A.store.set(SESS, r); } },
    clear() { try { const sid = sessionStorage.getItem("aaron-sid") || localStorage.getItem("aaron-sid-keep"); const r = reg(); if (sid) delete r[sid]; A.store.set(SESS, r); sessionStorage.removeItem("aaron-sid"); localStorage.removeItem("aaron-sid-keep"); localStorage.removeItem("aaron-session-keep"); sessionStorage.removeItem("aaron-session"); } catch (e) {} },
  };
  A.sha = async s => { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); };
  /* password hashing: PBKDF2-SHA256, 210,000 rounds, random salt per account */
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  A.hashPass = async (pass, salt = A.rand(16), iter = 210000) => {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pass)), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: iter }, k, 256);
    return `pbkdf2$${iter}$${salt}$${hex(bits)}`;
  };
  A.checkPass = async (pass, stored, legacyPrefix) => {
    if (!stored) return false;
    if (stored.startsWith("pbkdf2$")) { const [, iter, salt] = stored.split("$"); return (await A.hashPass(pass, salt, Number(iter))) === stored; }
    return legacyPrefix != null && (await A.sha(legacyPrefix + ":" + pass)) === stored;   // accounts made before v3
  };
  A.passIssue = p => String(p || "").length < 10 ? "Use at least 10 characters." : /^(.)\1+$/.test(p) || /^(password|1234567890|qwerty)/i.test(p) ? "That password is too easy to guess." : "";

  /* ---------- toasts and modals ---------- */
  A.toast = (title, text = "", ms = 4200) => {
    let box = A.$(".toasts"); if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); }
    const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<b>${A.esc(title)}</b>${A.esc(text)}`; box.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };
  /* modals use the native <dialog>: focus is trapped inside and returns to the button that opened it */
  let lastFocus = null;
  A.modal = (title, html, { actions = "", wide = false, onOpen } = {}) => {
    A.closeModal();
    lastFocus = document.activeElement;
    const v = document.createElement("dialog"); v.className = "modal-veil"; v.id = "modalVeil"; v.setAttribute("aria-label", title);
    v.innerHTML = `<div class="modal" style="${wide ? "max-width:900px" : ""}"><div class="modal-head"><h3>${A.esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div><div class="modal-body">${html}</div>${actions ? `<div class="row" style="margin-top:20px;justify-content:flex-end">${actions}</div>` : ""}</div>`;
    v.addEventListener("click", e => { if (e.target === v || e.target.closest("[data-close]")) A.closeModal(); });
    v.addEventListener("cancel", e => { e.preventDefault(); A.closeModal(); });
    document.body.appendChild(v); document.body.style.overflow = "hidden";
    if (v.showModal) v.showModal(); else v.setAttribute("open", "");
    const f = v.querySelector("input,textarea,select,button:not([data-close])"); if (f) setTimeout(() => f.focus(), 30);
    if (onOpen) onOpen(v);
    return v;
  };
  A.closeModal = () => { const v = A.$("#modalVeil"); if (v) { try { v.close && v.open && v.close(); } catch (e) {} v.remove(); } document.body.style.overflow = ""; if (lastFocus && lastFocus.focus && document.contains(lastFocus)) { lastFocus.focus(); } lastFocus = null; };
  A.copy = async (text, what = "Copied") => { try { await navigator.clipboard.writeText(text); A.toast(what, "It's on your clipboard."); } catch (e) { A.modal("Copy this", `<textarea class="input" style="min-height:200px">${A.esc(text)}</textarea>`); } };
  A.download = (name, text, type = "text/plain") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  A.ring = (p, size = 64, stroke = 6) => { const r = size / 2 - stroke, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, p || 0))), gid = "rg" + A.rand(4); return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF5CC8"/><stop offset=".5" stop-color="#8B7DFF"/><stop offset="1" stop-color="#3FE6E0"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Inter,sans-serif" font-weight="700" font-size="${size / 4.2}" fill="#F5F4FB">${Math.round((p || 0) * 100)}%</text></svg>`; };

  /* ---------- plans and modes ---------- */
  A.PLANS = {
    essentials: { name: "Essentials", price: 99, per: "per event", up: 300, blurb: "For club nights and smaller shows up to 300 guests.",
      features: ["All 8 AI agents", "Your own ticket shop with a QR code per ticket", "Riga venue directory and AI booking request", "Contract and rider reminders", "Manual, semi or fully automated"] },
    studio: { name: "Studio", price: 199, per: "per event", up: 1500, blurb: "For concerts and festivals-in-a-night up to 1,500 guests.",
      features: ["Everything in Essentials", "Sponsor pipeline with AI pitches", "Daily report and event-day final report", "Google Sheet ledger and Gmail sending", "Promo drafts in English (Latvian and Russian coming soon)"] },
    signature: { name: "Signature", price: 399, per: "per event", up: 6000, blurb: "For large venues and multi-room events.",
      features: ["Everything in Studio", "Up to 6,000 guests", "Several stages and run-of-shows", "Direct WhatsApp line to the founder", "Custom agents (coming soon)"] },
  };
  A.VAT = 0.21;  // Latvian standard VAT rate (PVN)
  A.MODES = (window.AUTO && AUTO.MODES) || {};

  /* ---------- connection (Gemini + Google Apps Script) ---------- */
  A.cfg = () => { const c = A.store.get("aaron-agency-connect", {}); if (!c.url && window.AARON_BACKEND) return { ...c, url: window.AARON_BACKEND, site: true }; return c; };
  A.setCfg = c => A.store.set("aaron-agency-connect", c);
  // The browser only knows the web app URL. It never holds the backend's master token: the
  // Apps Script only accepts limited public actions from browsers (see apps_script/src/bridge.gs).
  A.bridgeReady = () => { const c = A.cfg(); return !!c.url; };
  A.bridge = async body => {
    const c = A.cfg(); if (!c.url) return { ok: false, skipped: true, error: "Google isn't connected" };
    try { const r = await fetch(c.url, { method: "POST", body: JSON.stringify(body) }); const t = await r.text(); try { return JSON.parse(t); } catch (e) { return { ok: false, error: "The web app didn't answer with JSON" }; } }
    catch (e) { return { ok: false, error: "Couldn't reach Google (" + e.message + ")" }; }
  };
  // optional Gemini key for local demos: kept for this browser tab only (sessionStorage), never saved
  A.sessionKey = { get() { try { return sessionStorage.getItem("aaron-gemini-key") || ""; } catch (e) { return ""; } }, set(k) { try { k ? sessionStorage.setItem("aaron-gemini-key", k) : sessionStorage.removeItem("aaron-gemini-key"); } catch (e) {} } };
  try { const old = A.cfg(); if (old.key || old.token) { delete old.key; delete old.token; A.setCfg(old); } } catch (e) {}   // forget secrets saved by older versions

  /* ---------- AI writer: Gemini when a key is saved, a good template otherwise ---------- */
  const MODELS = ["gemini-flash-latest", "gemini-flash-lite-latest"];   // one list; "latest" aliases don't go stale
  let goodModel = null;
  A.aiMode = () => A.sessionKey.get() ? "gemini" : A.bridgeReady() ? "backend" : "template";
  A.ai = async (prompt, fallback, { json = false } = {}) => {
    const key = A.sessionKey.get();
    const fb = () => ({ text: typeof fallback === "function" ? fallback() : fallback, source: "template" });
    if (!key && A.bridgeReady()) {   // Gemini through the Apps Script, which keeps the key as a script property
      const r = await A.bridge({ action: "ai", prompt: String(prompt).slice(0, 12000), json });
      if (r.ok && r.text) { const text = A.plain(r.text); if (!json) return { text, source: "ai", model: r.model }; try { return { data: JSON.parse(text.replace(/^```(?:json)?\s*|```\s*$/g, "")), source: "ai", model: r.model }; } catch (e) {} }
      return fb();
    }
    if (!key) return fb();
    for (const model of goodModel ? [goodModel] : MODELS) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 2048, ...(json ? { responseMimeType: "application/json" } : {}) } }) });
          if (r.status === 404 || r.status === 400) break;
          if (r.status === 429 && attempt === 1) { await new Promise(res => setTimeout(res, 4000)); continue; }
          if (!r.ok) break;
          const d = await r.json(); const text = A.plain((d.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim());
          if (!text) continue;
          goodModel = model;
          if (json) { try { return { data: JSON.parse(text.replace(/^```(?:json)?\s*|```\s*$/g, "")), source: "ai", model }; } catch (e) { continue; } }
          return { text, source: "ai", model };
        } catch (e) { break; }
      }
    }
    return fb();
  };
  A.HOUSE = "You work for AARON, an AI event production agency in Riga, Latvia. Write like a capable, warm human colleague: plain natural language, short sentences, no hype, no emoji unless the channel needs it, no markdown. Never invent facts that aren't given.";

  /* ---------- accounts ---------- */
  // No built-in admin password any more: the first person to open #/admin-setup in a browser
  // chooses the admin passphrase for that browser (stored only as a PBKDF2 hash).
  A.customers = () => A.store.get("aaron-customers", []);
  A.saveCustomers = list => A.store.set("aaron-customers", list);
  A.findCustomer = id => A.customers().find(c => c.id === id);
  A.adminExists = () => !!A.store.get("aaron-admin", null);
  A.setAdmin = async pass => A.store.set("aaron-admin", { hash: await A.hashPass(pass), at: new Date().toISOString() });
  const LOCK = "aaron-login-guard";
  A.loginLocked = () => { const g = A.store.get(LOCK, { n: 0, until: 0 }); return g.until > Date.now() ? Math.ceil((g.until - Date.now()) / 1000) : 0; };
  A.login = async (user, pass) => {
    if (A.loginLocked()) return null;
    const u = String(user || "").trim().toLowerCase(); let who = null;
    // customers only: the owner signs in on the private owner page (owner.html → A.ownerLogin)
    {
      const list = A.customers(), c = list.find(c => c.username === u || (c.email || "").toLowerCase() === u);
      if (c && !c.suspended && await A.checkPass(pass, c.passHash, c.id)) {
        if (!c.passHash.startsWith("pbkdf2$")) { c.passHash = await A.hashPass(pass); A.saveCustomers(list); }   // upgrade old hashes
        who = { role: "customer", customerId: c.id, name: c.name, user: c.username || c.email };
      }
    }
    const g = A.store.get(LOCK, { n: 0, until: 0 });
    if (who) A.store.set(LOCK, { n: 0, until: 0 });
    else { g.n++; if (g.n >= 5) { g.until = Date.now() + Math.min(15 * 60e3, 30e3 * Math.pow(2, g.n - 5)); } A.store.set(LOCK, g); }
    return who;
  };
  A.demoLogin = () => { const c = A.findCustomer("c-demo"); if (!c) return false; A.session.set({ role: "customer", customerId: c.id, name: c.name, user: c.username }); return true; };

  /* ---------- workspaces (one per customer event) ---------- */
  A.wsKey = id => "aaron-ws-" + id;
  A.getWs = id => { const w = A.store.get(A.wsKey(id), null); if (w) A.migrate(w); return w; };
  A.saveWs = (ws, { sync = true } = {}) => {
    ws.updatedAt = new Date().toISOString();
    A.store.set(A.wsKey(ws.id), ws);
    // keep the live AI dashboard (dashboard.html) in step with this event
    const evs = A.store.get("aaron-events", []).filter(e => e.id !== ws.id);
    if (ws.id !== "northern-lights") { evs.push({ id: ws.id, owner: ws.customerId, created: ws.created, data: ws.event }); A.store.set("aaron-events", evs); }
    if (sync && ws.cloud && A.bridgeReady()) A.pushCloud(ws);
  };
  A.migrate = ws => {
    ws.promo = ws.promo || { socials: {}, library: [], codes: [] }; ws.promo.codes = ws.promo.codes || []; ws.promo.library = ws.promo.library || []; ws.promo.socials = ws.promo.socials || {};
    ws.orders = ws.orders || []; ws.outbox = ws.outbox || []; ws.activity = ws.activity || []; ws.reports = ws.reports || []; ws.approvals = ws.approvals || [];
    ws.sponsors = ws.sponsors || []; ws.suppliers = ws.suppliers || []; ws.incidents = ws.incidents || []; ws.checklist = ws.checklist || [];
    ws.automation = Object.assign({ contracts: { auto: true, everyDays: 5, maxReminders: 2 }, sponsors: { auto: false, everyDays: 7, minScore: 7, maxFollowups: 2 }, dailyReport: true, finalReport: true }, ws.automation || {});
    ws.event.bookings.forEach(b => { b.id = b.id || A.uid("act"); b.contract_status = b.contract_status || (b.contract_signed ? "signed" : b.contract_sent ? "sent" : "draft"); b.contract_signed = b.contract_status === "signed"; b.reminders = b.reminders || []; });
    ws.inside = ws.inside || 0; ws.clockOffset = ws.clockOffset || 0;
    return ws;
  };
  A.today = ws => A.addDays(A.isoToday(), (ws && ws.clockOffset) || 0);
  A.compute = ws => { try { return CORE.computeAll(ws.event, A.today(ws)); } catch (e) { console.error(e); return null; } };
  A.log = (ws, agent, text, level = "info") => { ws.activity.unshift({ at: A.stamp(), day: A.today(ws), agent, text, level }); ws.activity = ws.activity.slice(0, 400); };

  /* ---------- tickets ---------- */
  A.TIERS = ["Early bird", "Regular", "VIP"];
  A.tierStock = (ws, R) => {
    R = R || A.compute(ws); const E = ws.event.event;
    return A.TIERS.map(name => { const t = E.tiers[name] || { price: 0, limit: 0 }; const sold = R?.T.byTier[name]?.sold || 0;
      const capLeft = Math.max(0, E.capacity - (R?.T.sold || 0)); const left = t.limit == null ? capLeft : Math.max(0, Math.min(t.limit - sold, capLeft));
      return { name, price: t.price, limit: t.limit, sold, left, open: t.open !== false && left > 0 && !(name === "Early bird" && t.limit === 0) }; });
  };
  A.addOrder = (ws, order) => {
    ws.orders.unshift(order);
    const day = order.at.slice(0, 10);
    order.items.forEach(it => { ws.event.tickets_csv = ws.event.tickets_csv.replace(/\s*$/, "\n") + [day, "Ticket shop", it.tier, it.qty].join(",") + "\n"; });
    A.log(ws, "Box Office Analyst", `New order ${order.code}: ${order.items.map(i => i.qty + " × " + i.tier).join(", ")} for ${A.eur(order.total)} (${order.method}).`);
  };
  A.orderCode = () => TICKETS.orderCode();   // e.g. AR-7KQM-X3PD from crypto.getRandomValues

  /* ---------- automation runner ---------- */
  // Sends what the rules decided. With Google connected, mail really goes out through Gmail;
  // without it, messages are recorded as "simulated" so the whole flow can be demonstrated.
  A.deliver = async (ws, item) => {
    let status = "simulated", note = "Google isn't connected, so this was simulated.";
    if (A.bridgeReady() && item.to) {
      const r = await A.bridge({ action: "message", to: item.to, subject: item.subject, body: item.body, replyTo: ws.customer.email, kind: item.kind, event: ws.id, wsKey: A.cloudKey(ws) });
      status = r.ok ? (r.demoRouted ? "demo-inbox" : "sent") : "failed"; note = r.ok ? (r.demoRouted ? "Demo mode: delivered to the agency's own inbox, not to " + item.to + "." : "Sent with Gmail.") : (r.error || "failed");
      if (!r.ok && /unknown action/.test(r.error || "")) note = "Your Apps Script is the old version. Paste the new Code.gs and deploy a new version.";
    }
    ws.outbox.unshift({ id: A.uid("msg"), at: A.stamp(), day: A.today(ws), kind: item.kind, to: item.to, subject: item.subject, body: item.body, ref: item.ref, status, note });
    ws.outbox = ws.outbox.slice(0, 300);
    return status;
  };
  A.runAutomation = async (ws, { quiet = false } = {}) => {
    const today = A.today(ws);
    if (ws.cloud && A.bridgeReady() && ws.clockOffset === 0) return { skipped: "cloud" };   // Google runs it every morning
    const res = AUTO.run(ws, today);
    let sent = 0, drafted = 0, approvals = 0;
    for (const a of res.actions) {
      if (a.kind === "report") {
        const R = CORE.computeAll(ws.event, today);
        const since = ws.activity.filter(x => x.day === today).map(x => ({ agent: x.agent, text: x.text }));
        const rep = a.report === "final" ? AUTO.finalReport(ws, R, today) : AUTO.dailyReport(ws, R, today, since);
        ws.reports.unshift({ id: A.uid("rep"), at: A.stamp(), day: today, kind: a.report, subject: rep.subject, body: rep.body });
        await A.deliver(ws, { kind: "report", to: ws.customer.email, subject: rep.subject, body: rep.body, ref: a.report });
        continue;
      }
      if (a.draft) { ws.outbox.unshift({ id: A.uid("msg"), at: A.stamp(), day: today, kind: a.kind, to: a.to, subject: a.subject, body: a.body, ref: a.ref, status: "draft", note: "Automatic sending is off. Review and send it yourself." }); drafted++; continue; }
      if (a.approval) { ws.approvals.unshift({ id: A.uid("ap"), at: A.stamp(), day: today, status: "pending", kind: a.kind, title: (a.kind === "pitch" ? "Send the pitch to " : "Send a contract reminder to ") + a.ref, to: a.to, subject: a.subject, body: a.body, ref: a.ref }); approvals++; continue; }
      const st = await A.deliver(ws, a); if (st !== "failed") sent++;
    }
    res.log.forEach(l => A.log(ws, l.agent, l.text, l.level));
    A.saveWs(ws);
    if (!quiet && (sent || drafted || approvals || res.log.length)) A.toast("The agents worked", [sent && sent + " sent", drafted && drafted + " drafted", approvals && approvals + " waiting for approval"].filter(Boolean).join(" · ") || res.log[0]?.text || "");
    return { sent, drafted, approvals, log: res.log };
  };
  A.approve = async (ws, id, ok) => {
    const ap = ws.approvals.find(a => a.id === id); if (!ap || ap.status !== "pending") return;
    ap.status = ok ? "approved" : "rejected"; ap.decidedAt = A.stamp();
    if (ok) {
      const st = await A.deliver(ws, ap);
      if (ap.kind === "pitch") { const s = ws.sponsors.find(s => s.company === ap.ref); if (s) { s.stage = "contacted"; s.lastContact = A.today(ws); } }
      A.log(ws, ap.kind === "pitch" ? "Sponsorship Lead" : "Artist Liaison", `You approved: ${ap.title.toLowerCase()} (${st}).`);
    } else {
      if (ap.kind === "reminder") { const b = ws.event.bookings.find(b => b.act === ap.ref); if (b && b.reminders.at(-1) === ap.day) b.reminders.pop(); }
      if (ap.kind === "pitch") { const s = ws.sponsors.find(s => s.company === ap.ref); if (s) delete s.pitch_queued; }
      A.log(ws, "Event Producer", `You declined: ${ap.title.toLowerCase()}.`);
    }
    A.saveWs(ws);
  };

  /* ---------- cloud sync with the Apps Script backend ---------- */
  let pushT = null;
  // each workspace has its own random key; the backend ties the workspace to the first key it sees
  A.cloudKey = ws => { if (!ws.cloudKey) { ws.cloudKey = A.rand(24); A.store.set(A.wsKey(ws.id), ws); } return ws.cloudKey; };
  A.pushCloud = ws => { clearTimeout(pushT); pushT = setTimeout(async () => { const r = await A.bridge({ action: "saveWorkspace", id: ws.id, workspace: ws, wsKey: A.cloudKey(ws) }); if (!r.ok && !r.skipped) console.warn("cloud sync:", r.error); }, 800); };
  A.pullCloud = async ws => {
    if (!ws.cloud || !A.bridgeReady()) return ws;
    const r = await A.bridge({ action: "loadWorkspace", id: ws.id, wsKey: A.cloudKey(ws) });
    if (r.ok && r.workspace && String(r.workspace.updatedAt) > String(ws.updatedAt)) { const w = A.migrate(r.workspace); A.store.set(A.wsKey(w.id), w); return w; }
    return ws;
  };

  /* ---------- payment UI: see assets/pay.js (simulated; nothing is charged) ---------- */
  A.paymentForm = (el, opts) => PAY.mount(el, opts);

  /* ---------- QR codes (self-hosted generator, crisp SVG) ---------- */
  A.qr = (el, text, size = 148) => { if (!el) return; el.innerHTML = TICKETS.qrSvg(text, { size, label: "QR code: " + text }) || A.esc(text); };
  A.place = E => { const s = [E.venue, E.address].filter(Boolean).join(", "), city = E.city || "Riga"; return new RegExp(city.replace(/[^a-zā-ž ]/gi, ""), "i").test(s) || /rīga/i.test(s) && city === "Riga" ? s : s + ", " + city; };
  A.shopUrl = id => new URL("tickets.html?e=" + encodeURIComponent(id), location.href).href;

  /* ---------- demo data: the example customer and event ---------- */
  A.ensureSeed = async () => {
    if (A.store.get("aaron-seeded-v4", false) && A.customers().length) return;
    const D = A.clone(window.AARON_SEED);
    const contacts = { "DJ Kalns": ["Jonas Berg (manager)", "bookings@djkalns.example.com"], "Mira Vale": ["Mira Vale", "mira@miravale.example.com"], "Ostra Duo": ["Ilze Ostra", "hello@ostraduo.example.com"], "Lina K": ["Lina Krūmiņa", "lina@linak.example.com"] };
    D.bookings.forEach(b => { const c = contacts[b.act] || []; b.contact_name = c[0] || b.act; b.email = c[1] || ""; b.phone = ""; b.travel = /not booked/i.test(b.travel) ? "Flight from Berlin needed" : b.travel;
      b.contract_status = b.contract_signed ? "signed" : "sent"; b.reminders = []; });
    const mira = D.bookings.find(b => b.act === "Mira Vale"); if (mira) { mira.reminders = ["2026-11-15", "2026-11-20"]; mira.escalated = "2026-11-25"; }
    const id = "northern-lights", cid = "c-demo";
    const ws = { id, customerId: cid, plan: "studio", mode: "semi", cloud: false, created: "2026-10-20", clockOffset: 0,
      customer: { name: "Aaron Sebastian", email: "aaron.producer@example.com", phone: "", company: "Northern Lights Productions (example)" },
      event: D, audience: { ages: "20 to 35", segments: ["Students", "Young professionals", "Holiday visitors"], languages: ["English", "Latvian"], areas: "Riga, Jūrmala", interests: "Electronic music, live sets, design" },
      automation: { contracts: { auto: true, everyDays: 5, maxReminders: 2 }, sponsors: { auto: true, everyDays: 7, minScore: 8, maxFollowups: 2 }, dailyReport: true, finalReport: true },
      sponsors: [
        { id: A.uid("sp"), company: "Vilnis Craft Soda", contact: "Elina Ozola", email: "elina@vilnis.example.com", category: "Drinks", stage: "confirmed", amount: 500, score: 8, deliverables: "Bar branding, logo on screens" },
        { id: A.uid("sp"), company: "Saule Cinema Club", contact: "Matiss Kalnins", email: "matiss@saulecinema.example.com", category: "Independent cinema", stage: "lead", amount: 0, score: 9, pitch_queued: "2026-11-30", deliverables: "Cross-promotion to 4,000 members" },
        { id: A.uid("sp"), company: "Ritums Coffee", contact: "Arjun Menon", email: "arjun@ritums.example.com", category: "Coffee roaster", stage: "contacted", amount: 400, score: 8, lastContact: "2026-11-26", followups: [], deliverables: "After-midnight coffee bar" },
        { id: A.uid("sp"), company: "Nordlight Energy", contact: "Marta Liepa", email: "marta@nordlight.example.com", category: "Energy drink", stage: "negotiating", amount: 600, score: 7, deliverables: "Sampling at the door" },
        { id: A.uid("sp"), company: "Baltic Board Co", contact: "Daniel Kim", email: "daniel@balticboard.example.com", category: "Skate and streetwear", stage: "lead", amount: 0, score: 6, deliverables: "Logo on screens" },
        { id: A.uid("sp"), company: "Eastside Barbers", contact: "Laura Berzina", email: "laura@eastside.example.com", category: "Barber shop", stage: "declined", amount: 0, score: 4, deliverables: "" },
      ],
      suppliers: [
        { id: A.uid("su"), name: "Skaņa & Gaisma", service: "Sound and light", contact: "Andris", email: "andris@skana.example.com", cost: 1800, status: "confirmed" },
        { id: A.uid("su"), name: "Drošība Plus", service: "Security (6 guards)", contact: "Raimonds", email: "booking@drosiba.example.com", cost: 1200, status: "confirmed" },
        { id: A.uid("su"), name: "Bars & Co", service: "Bar, door and cloakroom staff", contact: "Kristīne", email: "kristine@barsco.example.com", cost: 900, status: "confirmed" },
        { id: A.uid("su"), name: "Tīrs Rīts", service: "Cleaning after the event", contact: "Office", email: "office@tirsrits.example.com", cost: 300, status: "quote" },
      ],
      checklist: [
        { id: A.uid("ck"), task: "Send the event notice to the venue's insurer", due: "2026-11-30", owner: "Producer", done: false },
        { id: A.uid("ck"), task: "Book 2 extra guards and a third entry lane", due: "2026-12-02", owner: "Crowd Safety Planner", done: false },
        { id: A.uid("ck"), task: "Confirm stage plot with the sound team", due: "2026-12-05", owner: "Venue & Logistics Planner", done: false },
        { id: A.uid("ck"), task: "Order wristbands (600 + 40 spare)", due: "2026-12-08", owner: "Producer", done: true },
        { id: A.uid("ck"), task: "Fire-safety walk-through with the venue", due: "2026-12-17", owner: "Crowd Safety Planner", done: false },
      ],
      promo: { socials: { instagram: "@northernlights.riga", facebook: "Northern Lights Night", tiktok: "@nln.riga", website: "northernlights.example.com" }, codes: [{ code: "STUDENT10", pct: 10, uses: 0 }, { code: "SAULE15", pct: 15, uses: 0 }], library: [] },
      orders: [], outbox: [], activity: [], reports: [], approvals: [], incidents: [], inside: 0,
    };
    A.migrate(ws);
    // a few recent shop orders so the box office isn't empty
    [["2026-11-28", "Regular", 2, "Card", "Elza B."], ["2026-11-29", "VIP", 2, "Apple Pay", "Toms K."], ["2026-11-29", "Regular", 4, "Bank link (Swedbank)", "Anna L."], ["2026-11-30", "Regular", 1, "Google Pay", "Marks P."], ["2026-11-30", "VIP", 1, "Card", "Sofija R."]].forEach(([d, tier, qty, method, name]) => {
      const price = ws.event.event.tiers[tier].price, o = { id: A.uid("ord"), code: A.orderCode(), at: d + " 18:20", items: [{ tier, qty, price }], subtotal: price * qty, discount: 0, total: price * qty, buyer: { name, email: name.split(" ")[0].toLowerCase() + "@example.com" }, method, status: "paid", checkedIn: 0, demo: true };
      o.tickets = TICKETS.makeTickets(o); A.addOrder(ws, o);
    });
    ws.activity = [];
    A.log(ws, "Artist Liaison", "Mira Vale: no signature after 2 reminders. Escalated to you.", "urgent");
    A.log(ws, "Box Office Analyst", "Sales are up 2.3× since the line-up announcement. Sell-out forecast moved to 7 December.");
    ws.approvals.push({ id: A.uid("ap"), at: "2026-11-30 09:00", day: "2026-11-30", status: "pending", kind: "pitch", title: "Send the pitch to Saule Cinema Club", to: "matiss@saulecinema.example.com", ref: "Saule Cinema Club",
      subject: "Northern Lights Night x Saule Cinema Club", body: "Hi Matiss,\n\nI'm producing Northern Lights Night at Hall Saule in Riga on 19 December. Most of our guests are students and young professionals, which overlaps a lot with your members.\n\nA simple idea: we feature Saule Cinema Club on the screens between sets and in our newsletter, and you share the event with your members with a small discount code (SAULE15). Would a short call next week work?\n\nBest regards,\nAaron\nNorthern Lights Night" });
    A.store.set(A.wsKey(id), ws);
    const hash = await A.hashPass(A.rand(24));   // demo account opens with the "Try the demo" button; no shared password
    const list = A.customers().filter(c => c.id !== cid);
    list.unshift({ id: cid, username: "client", name: "Aaron Sebastian", email: "aaron.producer@example.com", company: "Northern Lights Productions (example)", phone: "", plan: "studio", wsId: id, passHash: hash, created: "2026-10-20", paid: { method: "Visa •••• 4242", amount: A.PLANS.studio.price * (1 + A.VAT), at: "2026-10-20" }, demo: true });
    A.saveCustomers(list);
    A.store.set("aaron-seeded-v4", true);
  };

  /* ---------- new customer: build a full workspace from the onboarding answers ---------- */
  /* New events start from real numbers only. Tickets already sold on another platform are
     recorded as one honest line dated yesterday; no invented day-by-day history (audit 4.1). */
  A.salesCsv = (sold, tier = "Regular") => "date,channel,tier,qty\n" + [A.addDays(A.isoToday(), -1), sold ? "Other platforms (imported)" : "Ticket shop", tier, Math.max(0, sold | 0)].join(",") + "\n";
  A.buildWorkspace = (f, customer) => {
    const id = (f.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "event") + "-" + Date.now().toString(36).slice(-4);
    const cap = f.capacity;
    const event = { name: f.name, date: f.date, doors: f.doors, curfew: f.curfew, venue: f.venue, venueId: f.venueId || "", address: f.address, city: f.city || "Riga", tz: "Europe/Riga", capacity: cap, link: "", producer: customer.name.split(" ")[0], tagline: f.tagline, genre: f.genre,
      tiers: { "Early bird": { price: f.earlyPrice, limit: Math.min(f.earlyLimit, cap) }, "Regular": { price: f.regularPrice, limit: null }, "VIP": { price: f.vipPrice, limit: Math.min(f.vipLimit, cap) } },
      promo_budget: f.promo, must_not_say: ["free drinks", "guaranteed", "last tickets"] };
    const acts = f.acts.filter(a => a.act);
    const brief = `# Event brief: ${f.name}\n\n**What it is:** ${f.tagline || f.genre + " event"}.\n\n**Venue:** ${f.venue}${f.address ? ", " + f.address : ""}, Riga. Capacity ${cap}. Doors ${f.doors}, music must stop at ${f.musicEnd}, venue closes at ${f.curfew}.\n\n**Line-up:** ${acts.map(a => a.act).join(", ") || "to be confirmed"}.\n\n**Audience:** ${f.ages}; ${f.segments.join(", ")}. Languages: ${f.languages.join(", ")}. Mostly from ${f.areas}.\n\n**Tickets:** Early bird ${f.earlyPrice} EUR (${event.tiers["Early bird"].limit}), Regular ${f.regularPrice} EUR, VIP ${f.vipPrice} EUR (${event.tiers.VIP.limit}).\n\n**Goal:** sell out, break even a week before the event, and keep the entry queue under 30 minutes.\n\n**Tone:** ${f.tone}.\n\n**Things we must never say:** "free drinks", "guaranteed", "last tickets" (until fewer than 30 remain).`;
    const bookings = acts.map((a, i) => ({ id: A.uid("act"), act: a.act, role: i === acts.length - 1 ? "Headliner" : i === 0 ? "Opener" : "Support", fee_eur: a.fee, contact_name: a.contact || a.act, email: a.email, phone: a.phone,
      contract_status: a.status, contract_signed: a.status === "signed", contract_sent: a.status === "sent" ? A.isoToday() : undefined, rider_received: a.status === "signed", travel: "Local", deposit_paid_eur: 0, set: [a.start, a.end], reminders: [] }));
    const venue = { capacity: cap, entrances: f.lanes, guests_per_lane_per_min: 2, peak_arrival_share: 0.7, peak_window: "first hour after doors", guard_ratio: 100, extra_guards_entrances: 2, guards_booked: f.guards, guard_hours: 8, guard_rate_eur: 25, music_end: f.musicEnd, load_in: "14:00", doors: f.doors, lane_staff_cost_eur: 150 };
    const budget = { costs: [["Venue hire", f.venueHire], ["Production and stage design", f.production], ["Sound and light", f.sound], ["Bar, door and cloakroom staff", f.staff], ["Promotion", f.promo], ["Insurance", f.insurance], ["Other", f.other]], sponsors_confirmed: [] };
    const D = { event, brief, tickets_csv: A.salesCsv(Math.min(f.soldElsewhere, cap)), bookings, venue, budget, sponsors_csv: "company,contact,email,category,audience,past_events,note\n" };
    const ws = { id, customerId: customer.id, plan: f.plan, mode: f.mode, cloud: false, created: A.isoToday(), clockOffset: 0,
      customer: { name: customer.name, email: customer.email, phone: customer.phone, company: customer.company },
      event: D, audience: { ages: f.ages, segments: f.segments, languages: f.languages, areas: f.areas, interests: f.interests },
      automation: { contracts: { auto: f.autoContracts, everyDays: 5, maxReminders: 2 }, sponsors: { auto: f.mode !== "manual", everyDays: 7, minScore: 8, maxFollowups: 2 }, dailyReport: f.dailyReport, finalReport: true },
      sponsors: [], suppliers: f.contacts.filter(c => c.name).map(c => ({ id: A.uid("su"), name: c.name, service: c.role, contact: c.person, email: c.email, phone: c.phone, cost: 0, status: "to confirm" })),
      checklist: [
        { id: A.uid("ck"), task: "Confirm the venue booking and deposit", due: A.addDays(A.isoToday(), 3), owner: "Producer", done: false },
        { id: A.uid("ck"), task: "Book security (" + Math.ceil(cap / 100 + 2) + " guards for a full house)", due: A.addDays(A.isoToday(), 7), owner: "Crowd Safety Planner", done: false },
        { id: A.uid("ck"), task: "Confirm sound and light supplier", due: A.addDays(A.isoToday(), 10), owner: "Venue & Logistics Planner", done: false },
        { id: A.uid("ck"), task: "Fire-safety walk-through with the venue", due: A.addDays(f.date, -2), owner: "Crowd Safety Planner", done: false },
      ],
      promo: { socials: f.socials, codes: [], library: [] }, orders: [], outbox: [], activity: [], reports: [], approvals: [], incidents: [], inside: 0 };
    A.migrate(ws);
    A.log(ws, "Event Producer", `Welcome aboard. The agency set up ${f.name}: ticket shop, ${bookings.length} acts, budget and safety plan. Mode: ${A.MODES[f.mode]?.label}.`);
    return ws;
  };

  /* ---------- venue booking requests (directory in venues.js) ----------
     The AI drafts a request to the venue; it carries one-click Approve / Decline links to
     venue-reply.html. In the demo the email is never sent to a real venue: with Google connected
     it lands in the agency's own inbox, otherwise it's simulated. */
  A.venueInbox = () => A.store.get("aaron-venue-inbox", []);
  A.requestVenue = async (ws, venueId, { quiet = false } = {}) => {
    const v = VENUES.byId(venueId); if (!v) return null;
    const token = A.rand(20), base = TICKETS.base(location);
    const links = { approve: base + "venue-reply.html#" + token + ".yes", decline: base + "venue-reply.html#" + token + ".no", open: base + "venue-reply.html#" + token };
    const draft = VENUES.bookingDraft(ws, v, links), E = ws.event.event;
    const ai = await A.ai(`${A.HOUSE}\nWrite a short, polite booking request email to the venue "${v.name}" in Riga (${VENUES.TYPES[v.type]}, about ${v.capacity} guests). Event: ${E.name}, ${E.genre || "live event"}, on ${E.date}, doors ${E.doors}, music until ${ws.event.venue.music_end}, out by ${E.curfew}, up to ${Math.min(E.capacity, v.capacity)} guests. Organiser: ${ws.customer.name}${ws.customer.company ? ", " + ws.customer.company : ""}. Ask if the date is free and for their terms. Keep these two lines exactly, each on its own line:\nApprove: ${links.approve}\nDecline: ${links.decline}\nSign as "AARON Event Producer, on behalf of ${ws.customer.name}". Return only the email body.`, draft.body);
    let body = ai.text || draft.body; if (!body.includes(links.approve)) body += `\n\nApprove: ${links.approve}\nDecline: ${links.decline}`;
    const to = v.contact.email || "venue booking contact";
    const bk = { id: A.uid("vb"), token, venueId: v.id, venueName: v.name, kind: v.kind, status: "pending", at: A.stamp(), subject: draft.subject, body, ai: ai.source === "ai", to, history: [{ at: A.stamp(), text: "Request sent" + (ai.source === "ai" ? " (written by AI)" : "") }] };
    ws.venueBooking = bk; ws.venueRequests = [bk, ...(ws.venueRequests || []).filter(x => x.id !== bk.id)].slice(0, 20);
    Object.assign(E, { venue: v.name.replace(/ \(sample\)$/, ""), venueId: v.id, address: v.address || E.address || v.area });
    // never email a real venue from the demo: listed venues are always simulated, sample venues go to the agency inbox
    let status = "simulated", note = "Demo: shown in the venue inbox. Real venues are never emailed from the prototype.";
    if (v.kind === "sample" && A.bridgeReady()) { const r = await A.bridge({ action: "venueRequest", subject: "[Demo venue request] " + bk.subject, body: "Intended for: " + v.name + " <" + to + ">\n\n" + body, event: ws.id }); if (r.ok) { status = "demo-inbox"; note = "Delivered to the agency's own inbox (demo mode)."; } }
    ws.outbox.unshift({ id: A.uid("msg"), at: A.stamp(), day: A.today(ws), kind: "venue", to: v.name + (v.contact.email ? " <" + v.contact.email + ">" : ""), subject: bk.subject, body, ref: v.id, status, note });
    const inbox = A.venueInbox().filter(x => x.token !== token); inbox.unshift({ token, wsId: ws.id, venueId: v.id, venueName: v.name, event: E.name, date: E.date, organiser: ws.customer.name, subject: bk.subject, body, status: "pending", at: bk.at }); A.store.set("aaron-venue-inbox", inbox.slice(0, 100));
    const ck = ws.checklist.find(c => /venue booking/i.test(c.task)); if (ck) ck.task = "Confirm the venue booking with " + v.name.replace(/ \(sample\)$/, "");
    A.log(ws, "Venue & Logistics Planner", `Booking request sent to ${v.name}${ai.source === "ai" ? " (AI-written)" : ""}. Waiting for the venue to approve.`);
    A.saveWs(ws); if (!quiet) A.toast("Booking request sent", v.name + " · waiting for approval");
    return bk;
  };
  A.answerVenue = (token, yes, note = "") => {
    const inbox = A.venueInbox(), it = inbox.find(x => x.token === token); if (!it) return { ok: false, error: "not-found" };
    const ws = A.getWs(it.wsId); if (!ws) return { ok: false, error: "no-ws" };
    if (it.status !== "pending") return { ok: true, already: true, item: it };
    it.status = yes ? "approved" : "declined"; it.answeredAt = A.stamp(); it.note = note; A.store.set("aaron-venue-inbox", inbox);
    const bk = (ws.venueRequests || []).find(x => x.token === token) || ws.venueBooking;
    if (bk) { bk.status = it.status; bk.answeredAt = it.answeredAt; bk.note = note; bk.history.push({ at: it.answeredAt, text: (yes ? "Approved by the venue" : "Declined by the venue") + (note ? ": " + note : "") }); }
    if (ws.venueBooking && ws.venueBooking.token === token) ws.venueBooking = bk;
    const ck = ws.checklist.find(c => /venue booking/i.test(c.task)); if (ck && yes) ck.done = true;
    A.log(ws, "Venue & Logistics Planner", yes ? `${it.venueName} approved the booking for ${it.date}.${note ? " Note: " + note : ""}` : `${it.venueName} declined the booking.${note ? " Reason: " + note : ""} Pick another venue from the directory.`, yes ? "info" : "urgent");
    A.saveWs(ws, { sync: true });
    return { ok: true, item: it };
  };

  /* ---------- reveal-on-scroll for the public pages ---------- */
  A.reveal = () => { if (!("IntersectionObserver" in window)) { A.$$(".reveal").forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    A.$$(".reveal").forEach(e => io.observe(e)); };
})();
