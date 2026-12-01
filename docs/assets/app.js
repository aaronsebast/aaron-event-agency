/* AARON · shared engine for the portal, the ticket shop and the admin.
   Data lives in this browser (localStorage) and, when Google is connected, is synced to the
   Apps Script backend, which also runs the same automation rules every morning.
   Needs: core.js (CORE), automation.js (AUTO), seed.js (AARON_SEED). */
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
  A.uid = (p = "id") => p + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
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
  A.session = {
    get() { try { return JSON.parse(sessionStorage.getItem("aaron-session") || localStorage.getItem("aaron-session-keep") || "null"); } catch (e) { return null; } },
    set(v, keep) { try { sessionStorage.setItem("aaron-session", JSON.stringify(v)); if (keep) localStorage.setItem("aaron-session-keep", JSON.stringify(v)); } catch (e) {} },
    clear() { try { sessionStorage.removeItem("aaron-session"); localStorage.removeItem("aaron-session-keep"); } catch (e) {} },
  };
  A.sha = async s => { try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); } catch (e) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return "h" + h; } };

  /* ---------- toasts and modals ---------- */
  A.toast = (title, text = "", ms = 4200) => {
    let box = A.$(".toasts"); if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); }
    const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<b>${A.esc(title)}</b>${A.esc(text)}`; box.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };
  A.modal = (title, html, { actions = "", wide = false, onOpen } = {}) => {
    A.closeModal();
    const v = document.createElement("div"); v.className = "modal-veil"; v.id = "modalVeil";
    v.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${A.esc(title)}" style="${wide ? "max-width:860px" : ""}"><div class="modal-head"><h3>${A.esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div><div class="modal-body">${html}</div>${actions ? `<div class="row" style="margin-top:20px;justify-content:flex-end">${actions}</div>` : ""}</div>`;
    v.addEventListener("click", e => { if (e.target === v || e.target.closest("[data-close]")) A.closeModal(); });
    document.body.appendChild(v); document.body.style.overflow = "hidden";
    const f = v.querySelector("input,textarea,select,button:not([data-close])"); if (f) setTimeout(() => f.focus(), 30);
    if (onOpen) onOpen(v);
    return v;
  };
  A.closeModal = () => { const v = A.$("#modalVeil"); if (v) v.remove(); document.body.style.overflow = ""; };
  addEventListener("keydown", e => { if (e.key === "Escape") A.closeModal(); });
  A.copy = async (text, what = "Copied") => { try { await navigator.clipboard.writeText(text); A.toast(what, "It's on your clipboard."); } catch (e) { A.modal("Copy this", `<textarea class="input" style="min-height:200px">${A.esc(text)}</textarea>`); } };
  A.download = (name, text, type = "text/plain") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  A.ring = (p, size = 64, stroke = 6) => { const r = size / 2 - stroke, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, p || 0))); return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#EEEDF5" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#5261EB" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Satoshi,sans-serif" font-weight="600" font-size="${size / 4.2}" fill="#212127">${Math.round((p || 0) * 100)}%</text></svg>`; };

  /* ---------- plans and modes ---------- */
  A.PLANS = {
    essentials: { name: "Essentials", price: 290, per: "per event", up: 300, blurb: "For club nights and smaller shows up to 300 guests.",
      features: ["All 8 AI agents", "Your own ticket shop", "Contract and rider reminders", "Promo studio in EN, LV and RU", "Manual, semi or fully automated"] },
    studio: { name: "Studio", price: 590, per: "per event", up: 1500, blurb: "For concerts and festivals-in-a-night up to 1,500 guests.", featured: true,
      features: ["Everything in Essentials", "Sponsor pipeline with AI pitches", "Daily report and event-day final report", "Google Sheet ledger and Gmail sending", "Priority help during show week"] },
    signature: { name: "Signature", price: 1190, per: "per event", up: 6000, blurb: "For large venues and multi-room events.",
      features: ["Everything in Studio", "Up to 6,000 guests", "Several stages and run-of-shows", "Dedicated producer in Riga on call", "Custom agents for your workflow"] },
  };
  A.VAT = 0.21;  // Latvian standard VAT rate (PVN)
  A.MODES = (window.AUTO && AUTO.MODES) || {};

  /* ---------- connection (Gemini + Google Apps Script) ---------- */
  A.cfg = () => A.store.get("aaron-agency-connect", {});
  A.setCfg = c => A.store.set("aaron-agency-connect", c);
  A.bridgeReady = () => { const c = A.cfg(); return !!(c.url && c.token); };
  A.bridge = async body => {
    const c = A.cfg(); if (!c.url || !c.token) return { ok: false, skipped: true, error: "Google isn't connected" };
    try { const r = await fetch(c.url, { method: "POST", body: JSON.stringify({ token: c.token, ...body }) }); const t = await r.text(); try { return JSON.parse(t); } catch (e) { return { ok: false, error: "The web app didn't answer with JSON" }; } }
    catch (e) { return { ok: false, error: "Couldn't reach Google (" + e.message + ")" }; }
  };

  /* ---------- AI writer: Gemini when a key is saved, a good template otherwise ---------- */
  const MODELS = ["gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-flash-lite-latest"];
  let goodModel = null;
  A.ai = async (prompt, fallback, { json = false } = {}) => {
    const key = A.cfg().key;
    const fb = () => ({ text: typeof fallback === "function" ? fallback() : fallback, source: "template" });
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
  const ADMIN_HASH_INPUT = "admin:admin123";
  A.customers = () => A.store.get("aaron-customers", []);
  A.saveCustomers = list => A.store.set("aaron-customers", list);
  A.findCustomer = id => A.customers().find(c => c.id === id);
  A.login = async (user, pass) => {
    const u = String(user || "").trim().toLowerCase();
    if (u === "admin" && (await A.sha("admin:" + pass)) === (await A.sha(ADMIN_HASH_INPUT))) return { role: "admin", name: "Agency admin", user: "admin" };
    const c = A.customers().find(c => c.username === u || (c.email || "").toLowerCase() === u);
    if (c && c.passHash === await A.sha(c.id + ":" + pass)) return { role: "customer", customerId: c.id, name: c.name, user: c.username || c.email };
    return null;
  };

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
  A.orderCode = () => "AR-" + Math.random().toString(36).slice(2, 6).toUpperCase() + Math.floor(Math.random() * 90 + 10);

  /* ---------- automation runner ---------- */
  // Sends what the rules decided. With Google connected, mail really goes out through Gmail;
  // without it, messages are recorded as "simulated" so the whole flow can be demonstrated.
  A.deliver = async (ws, item) => {
    let status = "simulated", note = "Google isn't connected, so this was simulated.";
    if (A.bridgeReady() && item.to) {
      const r = await A.bridge({ action: "message", to: item.to, subject: item.subject, body: item.body, replyTo: ws.customer.email, kind: item.kind, event: ws.id });
      status = r.ok ? "sent" : "failed"; note = r.ok ? "Sent with Gmail." : (r.error || "failed");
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
  A.pushCloud = ws => { clearTimeout(pushT); pushT = setTimeout(async () => { const r = await A.bridge({ action: "saveWorkspace", id: ws.id, workspace: ws }); if (!r.ok && !r.skipped) console.warn("cloud sync:", r.error); }, 800); };
  A.pullCloud = async ws => {
    if (!ws.cloud || !A.bridgeReady()) return ws;
    const r = await A.bridge({ action: "loadWorkspace", id: ws.id });
    if (r.ok && r.workspace && String(r.workspace.updatedAt) > String(ws.updatedAt)) { const w = A.migrate(r.workspace); A.store.set(A.wsKey(w.id), w); return w; }
    return ws;
  };

  /* ---------- payment UI (front end only: nothing is charged, card data never leaves the page) ---------- */
  const ICONS = {
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12v3"/><rect x="3.5" y="8" width="17" height="11" rx="2.5"/><circle cx="16.5" cy="13.5" r="1.2" fill="currentColor"/></svg>',
    split: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12h9"/></svg>',
  };
  A.ICONS = ICONS;
  const luhn = n => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return n.length >= 12 && s % 10 === 0; };
  const brandOf = n => /^3[47]/.test(n) ? "American Express" : /^4/.test(n) ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^(5018|5020|5038|6304|6759|676[1-3]|67)/.test(n) ? "Maestro" : /^6(011|5)/.test(n) ? "Discover" : n ? "Card" : "";
  A.paymentForm = (el, { amount, label = "Pay", onPaid, payer }) => {
    const methods = [["card", "Card", "Visa · Mastercard · Amex · debit", ICONS.card], ["apple", "Apple Pay", "Touch ID or Face ID", ICONS.phone], ["google", "Google Pay", "Saved Google cards", ICONS.phone],
      ["paypal", "PayPal", "Pay with your PayPal account", ICONS.wallet], ["bank", "Bank link", "Swedbank · SEB · Citadele · Luminor", ICONS.bank], ["klarna", "Pay later", "Split into 3 payments", ICONS.split]];
    let m = "card";
    const draw = () => {
      el.innerHTML = `<div class="paymethods" role="radiogroup" aria-label="Payment method">${methods.map(([k, t, s, ic]) => `<button type="button" class="pm ${k === m ? "on" : ""}" role="radio" aria-checked="${k === m}" data-m="${k}"><span style="color:var(--primary)">${ic}</span><span style="text-align:left;line-height:1.2">${t}<small class="tiny muted" style="display:block;font-weight:400">${s}</small></span></button>`).join("")}</div>
        <div style="margin-top:16px" id="pmBody"></div>
        <div class="demo-note" style="margin-top:14px"><span>⚠</span><span><b>Prototype checkout.</b> No money is taken and card details never leave this page. A real launch would connect a payment provider such as Stripe or Montonio.</span></div>`;
      A.$$(".pm", el).forEach(b => b.addEventListener("click", () => { m = b.dataset.m; draw(); }));
      const body = A.$("#pmBody", el);
      if (m === "card") {
        body.innerHTML = `<div class="form-grid"><div class="field full"><label for="ccn">Card number</label><input id="ccn" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23"><span class="hint" id="ccBrand">Visa, Mastercard, American Express, Maestro and debit cards</span></div>
          <div class="field"><label for="cce">Expiry (MM/YY)</label><input id="cce" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"></div>
          <div class="field"><label for="ccc">Security code</label><input id="ccc" inputmode="numeric" autocomplete="cc-csc" placeholder="CVC" maxlength="4"></div>
          <div class="field full"><label for="cch">Name on card</label><input id="cch" autocomplete="cc-name" value="${A.esc(payer || "")}"></div></div>
          <div class="msg bad" id="ccMsg"></div><button type="button" class="btn btn-primary btn-lg" style="width:100%;margin-top:8px" id="payBtn">${label} ${A.eur2(amount)}</button>`;
        const num = A.$("#ccn", el);
        num.addEventListener("input", () => { const d = num.value.replace(/\D/g, "").slice(0, 19); const amex = /^3[47]/.test(d); num.value = amex ? d.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, (x, a, b, c) => [a, b, c].filter(Boolean).join(" ")) : d.replace(/(\d{4})(?=\d)/g, "$1 "); A.$("#ccBrand", el).textContent = brandOf(d) ? brandOf(d) + (amex ? " · 4-digit security code" : "") : "Visa, Mastercard, American Express, Maestro and debit cards"; });
        A.$("#cce", el).addEventListener("input", e => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; });
        A.$("#payBtn", el).addEventListener("click", () => {
          const d = num.value.replace(/\D/g, ""), [mm, yy] = A.$("#cce", el).value.split("/").map(Number), cvc = A.$("#ccc", el).value.replace(/\D/g, ""), amex = /^3[47]/.test(d);
          const now = new Date(), exp = new Date(2000 + (yy || 0), mm || 0, 1);
          const err = !luhn(d) ? "That card number doesn't look right." : !(mm >= 1 && mm <= 12) || exp <= now ? "Check the expiry date." : cvc.length !== (amex ? 4 : 3) ? `The security code should be ${amex ? 4 : 3} digits.` : !A.$("#cch", el).value.trim() ? "Add the name on the card." : "";
          if (err) { A.$("#ccMsg", el).textContent = err; return; }
          finish({ method: brandOf(d) + " •••• " + d.slice(-4), brand: brandOf(d), last4: d.slice(-4) });
        });
      } else if (m === "bank") {
        body.innerHTML = `<div class="field"><label for="bk">Your bank</label><select id="bk"><option>Swedbank</option><option>SEB</option><option>Citadele</option><option>Luminor</option><option>Revolut</option></select><span class="hint">You'd be sent to your bank to confirm, then straight back here.</span></div><button type="button" class="btn btn-primary btn-lg" style="width:100%;margin-top:14px" id="payBtn">Continue to bank · ${A.eur2(amount)}</button>`;
        A.$("#payBtn", el).addEventListener("click", () => finish({ method: "Bank link (" + A.$("#bk", el).value + ")" }));
      } else if (m === "klarna") {
        body.innerHTML = `<div class="callout">3 interest-free payments of <b>${A.eur2(amount / 3)}</b>: today, in 30 days and in 60 days.</div><button type="button" class="btn btn-primary btn-lg" style="width:100%;margin-top:14px" id="payBtn">Pay ${A.eur2(amount / 3)} today</button>`;
        A.$("#payBtn", el).addEventListener("click", () => finish({ method: "Pay later (3 instalments)" }));
      } else {
        const name = { apple: "Apple Pay", google: "Google Pay", paypal: "PayPal" }[m];
        body.innerHTML = `<button type="button" class="wallet-btn ${m}" id="payBtn">Pay with ${name}</button><p class="tiny muted center" style="margin:10px 0 0">${A.eur2(amount)} · you'd confirm on your ${m === "paypal" ? "PayPal account" : "phone or computer"}</p>`;
        A.$("#payBtn", el).addEventListener("click", () => finish({ method: name }));
      }
    };
    const finish = async info => {
      const b = A.$("#payBtn", el); b.disabled = true; b.innerHTML = '<span class="loader" style="border-color:rgba(255,255,255,.35);border-top-color:#fff"></span> Processing…';
      await new Promise(r => setTimeout(r, 1300));
      onPaid({ ...info, paidAt: new Date().toISOString(), demo: true });
    };
    draw();
  };

  /* ---------- QR codes (qrcodejs from cdnjs) ---------- */
  A.qr = (el, text, size = 148) => { el.innerHTML = ""; if (window.QRCode) { new QRCode(el, { text, width: size, height: size, colorDark: "#212127", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M }); } else { el.textContent = text; } };
  A.place = E => { const s = [E.venue, E.address].filter(Boolean).join(", "); return /riga|rīga/i.test(s) ? s : s + ", Riga"; };
  A.shopUrl = id => new URL("tickets.html?e=" + encodeURIComponent(id), location.href).href;

  /* ---------- demo data: the example customer and event ---------- */
  A.ensureSeed = async () => {
    if (A.store.get("aaron-seeded-v2", false) && A.customers().length) return;
    const D = A.clone(window.AARON_SEED);
    const contacts = { "DJ Kalns": ["Jonas Berg (manager)", "bookings@djkalns.example.com"], "Mira Vale": ["Mira Vale", "mira@miravale.example.com"], "Ostra Duo": ["Ilze Ostra", "hello@ostraduo.example.com"], "Lina K": ["Lina Krūmiņa", "lina@linak.example.com"] };
    D.bookings.forEach(b => { const c = contacts[b.act] || []; b.contact_name = c[0] || b.act; b.email = c[1] || ""; b.phone = ""; b.travel = /not booked/i.test(b.travel) ? "Flight from Berlin needed" : b.travel;
      b.contract_status = b.contract_signed ? "signed" : "sent"; b.reminders = []; });
    const mira = D.bookings.find(b => b.act === "Mira Vale"); if (mira) { mira.reminders = ["2026-11-15", "2026-11-20"]; mira.escalated = "2026-11-25"; }
    const id = "northern-lights", cid = "c-demo";
    const ws = { id, customerId: cid, plan: "studio", mode: "semi", cloud: false, created: "2026-10-20", clockOffset: 0,
      customer: { name: "Aaron Sebastian", email: "aaron.producer@example.com", phone: "", company: "Northern Lights Productions SIA" },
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
      const price = ws.event.event.tiers[tier].price; A.addOrder(ws, { id: A.uid("ord"), code: A.orderCode(), at: d + " 18:20", items: [{ tier, qty, price }], subtotal: price * qty, discount: 0, total: price * qty, buyer: { name, email: name.split(" ")[0].toLowerCase() + "@example.com" }, method, status: "paid", checkedIn: 0, demo: true });
    });
    ws.activity = [];
    A.log(ws, "Artist Liaison", "Mira Vale: no signature after 2 reminders. Escalated to you.", "urgent");
    A.log(ws, "Box Office Analyst", "Sales are up 2.3× since the line-up announcement. Sell-out forecast moved to 7 December.");
    ws.approvals.push({ id: A.uid("ap"), at: "2026-11-30 09:00", day: "2026-11-30", status: "pending", kind: "pitch", title: "Send the pitch to Saule Cinema Club", to: "matiss@saulecinema.example.com", ref: "Saule Cinema Club",
      subject: "Northern Lights Night x Saule Cinema Club", body: "Hi Matiss,\n\nI'm producing Northern Lights Night at Hall Saule in Riga on 19 December. Most of our guests are students and young professionals, which overlaps a lot with your members.\n\nA simple idea: we feature Saule Cinema Club on the screens between sets and in our newsletter, and you share the event with your members with a small discount code (SAULE15). Would a short call next week work?\n\nBest regards,\nAaron\nNorthern Lights Night" });
    A.store.set(A.wsKey(id), ws);
    const hash = await A.sha(cid + ":client123");
    const list = A.customers().filter(c => c.id !== cid);
    list.unshift({ id: cid, username: "client", name: "Aaron Sebastian", email: "aaron.producer@example.com", company: "Northern Lights Productions SIA", phone: "", plan: "studio", wsId: id, passHash: hash, created: "2026-10-20", paid: { method: "Visa •••• 4242", amount: 590 * 1.21, at: "2026-10-20" }, demo: true });
    A.saveCustomers(list);
    A.store.set("aaron-seeded-v2", true);
  };

  /* ---------- new customer: build a full workspace from the onboarding answers ---------- */
  function seeded(seed) { let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
  A.salesCsv = (id, sold, earlyLimit, vipLimit, days) => {
    const r = seeded(id), today = A.isoToday(), rows = [];
    if (!sold) return "date,channel,tier,qty\n" + [A.addDays(today, -1), "Ticket shop", "Regular", 0].join(",") + "\n";
    const w = Array.from({ length: days }, (_, i) => 0.6 + i / days * 1.4 + r() * 0.5), tot = w.reduce((a, b) => a + b, 0);
    let left = sold, early = earlyLimit, vip = 0;
    for (let i = 0; i < days && left > 0; i++) {
      const q = i === days - 1 ? left : Math.min(left, Math.round(sold * w[i] / tot)); if (q <= 0) continue; left -= q;
      const d = A.addDays(today, i - days), web = Math.round(q * .55), ig = Math.round(q * .25);
      for (const [ch, n0] of [["Website", web], ["Instagram link", ig], ["Partners", q - web - ig]]) {
        let n = n0; if (n <= 0) continue;
        const e = Math.min(n, early); if (e) { rows.push([d, ch, "Early bird", e]); early -= e; n -= e; }
        if (n > 1 && vip < vipLimit && ch === "Website" && r() < .45) { rows.push([d, ch, "VIP", 1]); vip++; n--; }
        if (n > 0) rows.push([d, ch, "Regular", n]);
      }
    }
    return "date,channel,tier,qty\n" + rows.map(x => x.join(",")).join("\n") + "\n";
  };
  A.buildWorkspace = (f, customer) => {
    const id = (f.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "event") + "-" + Date.now().toString(36).slice(-4);
    const cap = f.capacity;
    const event = { name: f.name, date: f.date, doors: f.doors, curfew: f.curfew, venue: f.venue, address: f.address, city: "Riga", capacity: cap, link: "", producer: customer.name.split(" ")[0], tagline: f.tagline, genre: f.genre,
      tiers: { "Early bird": { price: f.earlyPrice, limit: Math.min(f.earlyLimit, cap) }, "Regular": { price: f.regularPrice, limit: null }, "VIP": { price: f.vipPrice, limit: Math.min(f.vipLimit, cap) } },
      promo_budget: f.promo, must_not_say: ["free drinks", "guaranteed", "last tickets"] };
    const acts = f.acts.filter(a => a.act);
    const brief = `# Event brief: ${f.name}\n\n**What it is:** ${f.tagline || f.genre + " event"}.\n\n**Venue:** ${f.venue}${f.address ? ", " + f.address : ""}, Riga. Capacity ${cap}. Doors ${f.doors}, music must stop at ${f.musicEnd}, venue closes at ${f.curfew}.\n\n**Line-up:** ${acts.map(a => a.act).join(", ") || "to be confirmed"}.\n\n**Audience:** ${f.ages}; ${f.segments.join(", ")}. Languages: ${f.languages.join(", ")}. Mostly from ${f.areas}.\n\n**Tickets:** Early bird ${f.earlyPrice} EUR (${event.tiers["Early bird"].limit}), Regular ${f.regularPrice} EUR, VIP ${f.vipPrice} EUR (${event.tiers.VIP.limit}).\n\n**Goal:** sell out, break even a week before the event, and keep the entry queue under 30 minutes.\n\n**Tone:** ${f.tone}.\n\n**Things we must never say:** "free drinks", "guaranteed", "last tickets" (until fewer than 30 remain).`;
    const bookings = acts.map((a, i) => ({ id: A.uid("act"), act: a.act, role: i === acts.length - 1 ? "Headliner" : i === 0 ? "Opener" : "Support", fee_eur: a.fee, contact_name: a.contact || a.act, email: a.email, phone: a.phone,
      contract_status: a.status, contract_signed: a.status === "signed", contract_sent: a.status === "sent" ? A.isoToday() : undefined, rider_received: a.status === "signed", travel: "Local", deposit_paid_eur: 0, set: [a.start, a.end], reminders: [] }));
    const venue = { capacity: cap, entrances: f.lanes, guests_per_lane_per_min: 2, peak_arrival_share: 0.7, peak_window: "first hour after doors", guard_ratio: 100, extra_guards_entrances: 2, guards_booked: f.guards, guard_hours: 8, guard_rate_eur: 25, music_end: f.musicEnd, load_in: "14:00", doors: f.doors, lane_staff_cost_eur: 150 };
    const budget = { costs: [["Venue hire", f.venueHire], ["Production and stage design", f.production], ["Sound and light", f.sound], ["Bar, door and cloakroom staff", f.staff], ["Promotion", f.promo], ["Insurance", f.insurance], ["Other", f.other]], sponsors_confirmed: [] };
    const D = { event, brief, tickets_csv: A.salesCsv(id, Math.min(f.soldElsewhere, cap), event.tiers["Early bird"].limit, event.tiers.VIP.limit, 21), bookings, venue, budget, sponsors_csv: "company,contact,email,category,audience,past_events,note\n" };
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

  /* ---------- reveal-on-scroll for the public pages ---------- */
  A.reveal = () => { if (!("IntersectionObserver" in window)) { A.$$(".reveal").forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    A.$$(".reveal").forEach(e => io.observe(e)); };
})();
