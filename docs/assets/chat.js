/* AARON · assistant widget for the public pages.
   Answers from a built-in guide (plans, venues, tickets, modes, payments, contact) so it works
   with no setup. If the agency's Apps Script backend has a Gemini key, or a Gemini key was added
   for this tab in Settings, it answers with live AI instead, grounded in the same guide.
   For anything technical it hands over to the founder on WhatsApp (the Contact option). */
(function () {
  "use strict";
  const WA = "37125449941", WA_NICE = "+371 25 449 941";
  const waLink = (text = "Hi AARON, I have a question about the event agency.") => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const linkify = s => esc(s).replace(/\[([^\]]+)\]\(act:([a-z-]+)\)/g, (m, t, a) => `<button type="button" class="chat-act" data-act="${a}">${t}</button>`).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => /^(https:\/\/wa\.me\/|[a-z0-9.\-]+\.html|app\.html|#)/i.test(u) ? `<a href="${u}"${/^https/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>` : t);
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  const GUIDE = `AARON is an AI event production agency in Riga, Latvia. Eight AI agents (box office, contracts, promo, sponsors, venue & run-of-show, crowd safety, budget, producer) run an event and report daily. Plans per event (+21% VAT), with a launch offer: Essentials €99 (was €132, 25% off) up to 300 guests; Studio €199 (was €398, 50% off) up to 1,500; Signature €399 (was €1,596, 75% off) up to 6,000. Customers get a daily email report every morning and can press "Email me an update" in their dashboard for an instant one; ticket buyers can get their tickets emailed again from My tickets. Three automation modes: Manual, Semi-automated, Fully automated, switchable any time. Ticket shop gives every guest a unique QR code that opens a ticket check page with any phone camera or Google Lens, checked in once at the door. Checkout offers card, Apple Pay, Google Pay, PayPal and bank link, but in this demo payments are simulated and nothing is charged. Venue directory lists 39 Riga clubs, bars, pubs, halls and open-air spaces with capacity and rent guides (estimates; sample venues are made up). When buying a plan you pick a venue and the AI writes a booking request; the venue approves or declines by one click (the demo never emails real venues). Ticket shop is in English, Latvian and Russian. The founder AARON answers on WhatsApp ${WA_NICE}. Pages: plan your event app.html#/buy, demo dashboard app.html#/demo, venues venues.html, ticket shop tickets.html?e=northern-lights, my tickets tickets.html?mine=1.`;

  const INTENTS = [
    { k: ["hello", "hi", "hey", "sveiki", "privet", "привет", "labdien"], a: () => "Hi! I'm the AARON assistant. I can help you pick a plan, find a venue in Riga, explain the QR tickets or get you to a human. What are you planning?" },
    { k: ["price", "cost", "plan", "how much", "pricing", "euro", "€", "cena", "цена", "subscription"], a: () => "Launch offer, one price per event (plus 21% VAT):\n• Essentials €99 instead of €132 (25% off), up to 300 guests\n• Studio €199 instead of €398 (50% off), up to 1,500 guests\n• Signature €399 instead of €1,596 (75% off), up to 6,000 guests\nAll eight agents and all three automation modes are in every plan. [Compare plans](index.html#pricing) or [start setting up](app.html#/buy)." },
    { k: ["venue", "club", "bar", "pub", "outdoor", "open air", "open-air", "hall", "place", "location", "where", "rent", "arena", "garden", "terrace", "klubs", "клуб"], a: venueAnswer },
    { k: ["qr", "scan", "lens", "camera", "ticket check", "door", "check in", "check-in", "entry"], a: () => "Every guest gets their own QR code. It's a normal web link, so any phone camera or Google Lens opens the ticket check: it shows the event, the guest and whether the ticket is valid. On the organiser's door device it checks the guest in once, so a screenshot can't get two people in. [Try buying a demo ticket](tickets.html?e=northern-lights)." },
    { k: ["ticket", "buy ticket", "shop", "biļet", "билет", "my tickets", "lost"], a: () => "You can try the example shop here: [Northern Lights Night tickets](tickets.html?e=northern-lights). Tickets you buy are kept in this browser under [My tickets](tickets.html?mine=1), each with its own QR code." },
    { k: ["pay", "payment", "card", "apple", "google pay", "paypal", "bank", "refund", "charge", "money"], a: () => "The checkout takes card, Apple Pay, Google Pay, PayPal and bank link, with a live card preview. In this demo it's simulated: no money is taken and card details never leave the page. A real launch would plug in Stripe or Montonio." },
    { k: ["start", "sign up", "signup", "register", "begin", "create", "set up", "setup", "onboard", "book", "how do i"], a: () => "Setting up takes about ten minutes: choose a plan, create your account, describe the event and pick a venue from the Riga directory, choose an automation mode, then pay (simulated). Your dashboard and ticket shop open straight away. [Plan your event](app.html#/buy)." },
    { k: ["demo", "try", "login", "log in", "password", "account", "dashboard", "test"], a: () => "You can look around a full example dashboard without signing up: [open the demo dashboard](app.html#/demo). Accounts you create are kept in your own browser in this demo." },
    { k: ["mode", "automat", "manual", "semi", "approve", "approval"], a: () => "Three modes, switchable any time:\n• Manual: nothing goes out until you approve it.\n• Semi-automated: routine reminders and confirmations run alone; first contact and money wait for you.\n• Fully automated: the agents send and decide, and you get an evening report." },
    { k: ["contract", "artist", "rider", "remind", "dj", "band"], a: () => "The Artist Liaison sends each contract and a polite reminder every five days. After two reminders with no signature it stops and alerts you at the top of your dashboard. You can switch automatic sending off and just get drafts." },
    { k: ["sponsor", "brand", "partner"], a: () => "The Sponsorship Lead scores each brand's fit for your audience, drafts the pitch and follow-ups, and tracks the deal. First pitches always wait for your approval unless you choose fully automated." },
    { k: ["update", "report", "email me", "resend", "again", "lost my", "didn't get", "no email", "mail"], a: () => "Every customer gets a short report by email each morning. Need one right now? Open your dashboard and press \"Email me an update\". Bought tickets and lost the email? Open [My tickets](tickets.html?mine=1) and press \"Email my tickets again\"." },
    { k: ["language", "latvian", "russian", "english", "latviski", "по-русски"], a: () => "The ticket shop and checkout are in English, Latvian and Russian. Promo drafts are English today, with Latvian and Russian coming." },
    { k: ["safe", "secure", "privacy", "data", "gdpr", "security"], a: () => "In this demo your account and event live only in your own browser, passwords are stored as salted hashes, and payments are simulated. A public launch would move accounts, orders and payments to a proper server." },
    { k: ["human", "person", "contact", "whatsapp", "phone", "call", "help", "support", "technical", "problem", "bug", "error", "aaron", "owner", "founder"], a: () => `Happy to get you to a person. The founder, AARON, answers technical and planning questions on WhatsApp: [message ${WA_NICE}](${waLink()}).` },
  ];
  function venueAnswer(q) {
    if (!window.VENUES) return "Browse Riga clubs, bars, pubs, halls and open-air spaces in the [venue directory](venues.html).";
    const s = norm(q), type = /club|klub|клуб|night/.test(s) ? "club" : /pub|krog|паб/.test(s) ? "pub" : /\bbar|cocktail|бар/.test(s) ? "bar" : /outdoor|open.?air|garden|terrace|park|summer|brivdab/.test(s) ? "outdoor" : /hall|concert|conference|zale|зал/.test(s) ? "hall" : /arena/.test(s) ? "arena" : "";
    const n = Number((s.match(/(\d[\d,\s]{1,6})\s*(people|guests|pax|persons|cilv|чел)?/) || [])[1]?.replace(/[,\s]/g, "")) || 0;
    let list = VENUES.search({ type, minCap: n > 10 && n < 60000 ? n : 0 }).sort((a, b) => (n ? a.capacity - b.capacity : b.capacity - a.capacity));
    if (!list.length) return `I couldn't find a ${type || "venue"} for ${n} guests in the directory. Have a look at [all venues](venues.html) or ask AARON on [WhatsApp](${waLink("Hi AARON, I need a venue in Riga for " + n + " guests.")}).`;
    list = list.slice(0, 3);
    return `Here ${list.length === 1 ? "is one" : "are a few"}${type ? " " + VENUES.TYPES[type].toLowerCase() + (list.length > 1 && !/s$/.test(VENUES.TYPES[type]) ? "s" : "") : ""}${n ? " for about " + n + " guests" : ""}:\n` + list.map(v => `• [${v.name}](venues.html#${v.id}), ${v.area}, up to ${v.capacity.toLocaleString("en-US")} · ${VENUES.rateText(v)} (${VENUES.rateLabel(v)})`).join("\n") + `\nWhen you set up your event you can pick one and the AI writes the booking request. [See all venues](venues.html).`;
  }
  /* ---------- inside the dashboard: the assistant knows the signed-in organiser's event (or the owner's agency) ---------- */
  const ROUTES_C = [
    [["refund", "order", "buyer", "who bought"], "Orders", "#/c/tickets/orders", "Every order, with refunds and resending tickets."],
    [["check in", "check-in", "door", "scan", "entrance"], "Door check-in", "#/c/tickets/checkin", "Scan or tap each guest in at the door."],
    [["promo code", "discount", "coupon", "student code"], "Promo codes", "#/c/tickets/codes", "Make discount codes with limits."],
    [["ticket", "sales", "sold", "box office", "tier", "price", "stock", "shop"], "Tickets & box office", "#/c/tickets", "Sales, stock per tier, forecast and your shop link."],
    [["contract", "rider", "artist", "sign", "dj", "band", "reminder"], "Contracts & riders", "#/c/contracts", "Send contracts, see reminders, mark signed."],
    [["poster", "qr poster"], "Poster", "#/c/promo/poster", "A poster with your QR code, ready to print or post."],
    [["post", "story", "instagram", "tiktok", "facebook", "sms", "newsletter", "press", "promo", "social", "caption"], "Promo studio", "#/c/promo", "Drafts for every channel; you copy and post them."],
    [["sponsor", "brand deal", "partner"], "Sponsors", "#/c/sponsors", "Leads, fit scores and pitches."],
    [["running order", "run of show", "run-of-show", "set time", "schedule", "supplier", "checklist", "venue booking", "venue"], "Venue & run-of-show", "#/c/venue", "Your venue, set times, suppliers and checklist."],
    [["guard", "security", "safety", "queue", "capacity", "incident", "counter"], "Crowd safety", "#/c/safety", "Guards, lanes, queue time and the live counter."],
    [["excel", "spreadsheet", "xlsx", "financial report", "report", "to-do", "todo", "to do list"], "Reports & Excel", "#/c/reports", "Download the Excel report or get it by email."],
    [["budget", "cost", "vat", "profit", "break even", "break-even", "finance", "expense", "income"], "Budget & finance", "#/c/budget", "Costs, income, VAT and profit."],
    [["approve", "approval", "outbox", "sent messages", "activity"], "Producer & reports", "#/c/producer", "Approvals, everything sent, and what the agents did."],
    [["brand", "colour", "color", "theme", "look", "font", "photo", "dark mode", "light mode"], "Brand & look", "#/c/brand", "Style your ticket shop and this dashboard."],
    [["mode", "automatic", "manual", "semi", "password", "account", "google", "connect", "settings", "delete my"], "Settings", "#/c/settings", "Mode, automation switches, account and connections."],
  ];
  const ROUTES_O = [
    [["cancel", "pause", "edit event", "change event", "delete event", "remove event", "reopen", "event"], "Events", "#/a/events", "Edit, pause sales, cancel (buyers told and refunded) or delete any event."],
    [["add customer", "new customer", "customer", "user", "account", "suspend", "reset password", "client"], "Customers", "#/a/customers", "Add, edit, pause, reset passwords or delete customers."],
    [["refund", "order", "buyer"], "Orders", "#/a/orders", "Every order; refund or email the buyer."],
    [["venue", "club", "hall", "add venue", "hide venue"], "Venues", "#/a/venues", "Add, edit or hide venues in the directory."],
    [["report", "excel", "financial", "to-do", "todo"], "Reports", "#/a/reports", "Excel, daily report and to-do for any event, or all of them."],
    [["trash", "restore", "undo delete", "deleted"], "Trash", "#/a/trash", "Deleted events, restorable for 30 days."],
    [["password", "login", "security", "passphrase", "sign out"], "Login & security", "#/a/security", "Change your login and connect live sync."],
    [["audit", "history", "who changed", "log"], "Audit log", "#/a/audit", "Every change made in the console."],
    [["message", "email sent", "outbox"], "Messages", "#/a/automation", "Every email the agents sent or simulated."],
  ];
  const where = () => { const P = window.P, A = window.A; if (!A || !A.session || !P) return null; const s = A.session.get(); if (!s) return null; if (location.hash.startsWith("#/a")) return { role: "owner" }; return P.ws ? { role: "customer", ws: P.ws } : null; };
  const route = (list, s) => { let best = null, sc = 0; list.forEach(r => { const v = r[0].reduce((a, k) => a + (s.includes(k) ? k.length : 0), 0); if (v > sc) { sc = v; best = r; } }); return best; };
  const eurS = n => "€" + Math.round(n).toLocaleString("en-US");
  function portalAnswer(q) {
    const w = where(); if (!w) return null;
    const s = norm(q), A = window.A, nav = /(where|how (do|can|to)|open|take me|go to|find|show me|i want to|can i|change|edit|add|remove|delete|cancel)/.test(s);
    if (w.role === "owner") {
      const ev = A.customers().map(c => ({ c, ws: c.wsId && A.getWs(c.wsId) })).filter(x => x.ws);
      if (/how (are|is)|overview|status|doing|summary|all events|how many/.test(s) && !nav) {
        const paid = ev.flatMap(x => x.ws.orders).filter(o => o.status === "paid"), cancelled = ev.filter(x => x.ws.status === "cancelled");
        const urgent = ev.map(x => { const R = A.compute(x.ws); return { n: x.ws.event.event.name, u: R ? AUTO.attention(x.ws, R, A.today(x.ws)).filter(i => i.level === "urgent").length : 0 }; }).filter(x => x.u);
        return `${ev.length} events and ${A.customers().length} customers. ${paid.length} paid orders, ${eurS(paid.reduce((a, o) => a + o.total, 0))} in ticket sales.${cancelled.length ? " Cancelled: " + cancelled.map(x => x.ws.event.event.name).join(", ") + "." : ""}${urgent.length ? "\nUrgent: " + urgent.map(x => x.n + " (" + x.u + ")").join(", ") + "." : " Nothing urgent."}\n[Open the overview](#/a)`;
      }
      const r = route(ROUTES_O, s);
      if (r) return `${r[3]}\n[Go to ${r[1]}](${r[2]})` + (/delete|remove/.test(s) && r[1] === "Events" ? "\nDeleted events go to Trash for 30 days, so a mistake can be undone." : "") + (/cancel/.test(s) ? "\nWhen you cancel, you choose whether buyers are emailed and refunded straight away." : "");
      if (/find|search/.test(s)) return "Press Ctrl+K (or Find at the top) to jump to any event, customer or page.\n[Open Find](act:find)";
      return null;
    }
    const ws = w.ws, R = A.compute(ws); if (!R) return null; const E = ws.event.event, T = R.T, Bu = R.Bu, today = A.today(ws), days = AUTO.days(today, E.date);
    const income = T.revenue + Bu.sponsor, profit = income - Bu.totalFix;
    if (/excel|spreadsheet|xlsx/.test(s) || (/report/.test(s) && /download|get|send|email|mail|want|need/.test(s))) {
      const mail = /email|mail|send/.test(s);
      return (mail ? "I can email it to " + ws.customer.email + " with the Excel file attached." : "Here's your financial report as an Excel file: summary, tiers, every order, costs, income and artists.") + `\n[Download Excel](act:excel) [Email me the Excel](act:mail-financial)\nYou can also reply REPORT to any AARON email. [All reports](#/c/reports)`;
    }
    if (/to-?do|to do|what (should|do) i|next step|what now|needs? (me|my)|attention|urgent|priorit/.test(s)) {
      const list = REPORT_TODO(ws, R, today).slice(0, 5);
      return (list.length ? "Here's what needs you:\n" + list.map(t => `• ${t.what} (${t.when})`).join("\n") : "Nothing needs you right now. The agents are on it.") + "\n[Email me the to-do list](act:mail-todo) [Open home](#/c)";
    }
    if (/how many|sold|sales|selling|tickets left|sell out|sellout|sell-out/.test(s) && !nav)
      return `${T.sold} of ${T.cap} tickets sold (${Math.round(T.pct * 100)}%), ${eurS(T.revenue)} so far. ${T.left} left. Sell-out forecast: ${T.selloutDate || "not before the night at this pace"}.\n[Open Tickets](#/c/tickets)`;
    if (/profit|loss|money|revenue|income|earn|break.?even|budget|cost|financ/.test(s) && !nav)
      return `Income so far ${eurS(income)} (tickets ${eurS(T.revenue)} + sponsors ${eurS(Bu.sponsor)}). Planned costs ${eurS(Bu.totalFix)}, so ${profit >= 0 ? "profit " + eurS(profit) : eurS(-profit) + " still to cover"}. Break-even: ${Bu.gapToBreakEven <= 0 ? "reached" : "forecast " + (Bu.beDate || "not before the night")}.\n[Open Budget](#/c/budget) [Download Excel](act:excel)`;
    if (/unsigned|not signed|sign(ed)?\b|contract/.test(s) && !nav) {
      const un = ws.event.bookings.filter(b => b.contract_status !== "signed");
      return (un.length ? un.map(b => `• ${b.act}: ${b.escalated ? "urgent, no answer after " + (b.reminders || []).length + " reminders" : b.contract_status === "sent" ? (b.reminders || []).length + " reminder(s) so far" : "not sent yet"}`).join("\n") : "Every contract is signed.") + "\n[Open Contracts](#/c/contracts)";
    }
    if (/how (long|many days)|days (left|to go)|when is (my|the) event/.test(s)) return `${E.name} is on ${A.niceLong(E.date)}, ${days >= 0 ? days + " days from now" : "already past"}. Doors ${E.doors}.`;
    if (/guard|security|queue/.test(s) && !nav) return `${R.S.need} guards needed for ${R.S.attendance} guests, ${R.S.booked} booked${R.S.gap > 0 ? " (" + R.S.gap + " short)" : ""}. Queue at peak: ${R.S.entry.wait} min with ${R.S.entry.lanes} lanes.\n[Open Crowd safety](#/c/safety)`;
    if (/email me|send me/.test(s) && /update|daily/.test(s)) return "Sure.\n[Email me the daily report](act:mail-daily)";
    const r = route(ROUTES_C, s);
    if (r) return `${r[3]}\n[Go to ${r[1]}](${r[2]})`;
    if (/find|search|where/.test(s)) return "Press Ctrl+K (or Find at the top) and type what you're looking for.\n[Open Find](act:find)";
    return null;
  }
  const REPORT_TODO = (ws, R, today) => (window.REPORT ? REPORT.todo(ws, R, today) : AUTO.attention(ws, R, today).map(a => ({ when: a.level === "urgent" ? "Today" : "This week", what: a.title })));
  function context() {
    const w = where(); if (!w || w.role !== "customer") return "";
    const ws = w.ws, R = window.A.compute(ws); if (!R) return ""; const E = ws.event.event;
    return `SIGNED-IN ORGANISER'S EVENT (their own data, you may use it): ${E.name} on ${E.date} at ${E.venue}. ${R.T.sold}/${R.T.cap} sold, ticket revenue €${Math.round(R.T.revenue)}, costs €${Math.round(R.Bu.totalFix)}, sponsors €${Math.round(R.Bu.sponsor)}. Mode: ${ws.mode}. Pages: #/c/tickets, #/c/contracts, #/c/promo, #/c/sponsors, #/c/venue, #/c/safety, #/c/budget, #/c/producer, #/c/reports (Excel), #/c/brand, #/c/settings.`;
  }
  async function runAct(a, add) {
    const A = window.A, w = where();
    if (a === "find") { window.OWNERUI ? OWNERUI.openFind() : document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })); return; }
    if (!w || w.role !== "customer") { add("Sign in to your dashboard first.", false); return; }
    if (a === "excel") { A.excelReport(w.ws); add("Downloading your Excel report now.", false); return; }
    const kind = { "mail-financial": "financial", "mail-daily": "daily", "mail-todo": "todo" }[a]; if (!kind) return;
    const r = await A.emailReport(w.ws, kind);
    add(r.ok ? `Done. It's on its way to ${w.ws.customer.email}${kind === "financial" ? " with the Excel file attached" : ""}.` : r.error ? "That didn't go out: " + r.error : "Google isn't connected for your event, so I put it in your outbox as simulated. [Download Excel](act:excel) works any time.", false);
  }

  function localAnswer(q) {
    const s = norm(q); let best = null, score = 0;
    INTENTS.forEach(it => { const sc = it.k.reduce((a, k) => a + (s.includes(norm(k)) ? k.length : 0), 0); if (sc > score) { score = sc; best = it; } });
    return best ? best.a(q) : `I'm not sure about that one. I can help with plans, venues, QR tickets, payments and how the agents work. For anything else, AARON answers on [WhatsApp](${waLink("Hi AARON, " + q)}).`;
  }
  async function aiAnswer(q, history) {
    let key = "", url = ""; try { key = sessionStorage.getItem("aaron-gemini-key") || ""; url = JSON.parse(localStorage.getItem("aaron-agency-connect") || "{}").url || ""; } catch (e) {}
    if (!key && !url) return null;
    const prompt = `You are the friendly assistant on the AARON website. Answer in the user's language, in 1 to 4 short sentences, plain text. Only use these facts; if unsure, suggest WhatsApp. You may add one markdown link from the pages listed.\nFACTS: ${GUIDE}\n${context()}\nCONVERSATION:\n${history.slice(-6).map(m => (m.me ? "User: " : "Assistant: ") + m.text).join("\n")}\nUser: ${q}\nAssistant:`;
    try {
      if (key) {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.5, maxOutputTokens: 400 } }) });
        if (!r.ok) return null; const d = await r.json(); return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim() || null;
      }
      const r = await fetch(url, { method: "POST", body: JSON.stringify({ action: "ai", prompt }) }); const d = await r.json(); return d.ok ? String(d.text || "").trim() : null;
    } catch (e) { return null; }
  }

  let avN = 0;
  const avatar = size => { const id = "av" + (++avN);
    return `<svg class="lux-av" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E7B8"/><stop offset=".45" stop-color="#D4AF5F"/><stop offset="1" stop-color="#8C6A2C"/></linearGradient><radialGradient id="${id}o" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#2B2934"/><stop offset="1" stop-color="#060609"/></radialGradient></defs><circle cx="20" cy="20" r="19.5" fill="url(#${id}o)"/><circle cx="20" cy="20" r="18" fill="none" stroke="url(#${id}g)" stroke-width="1.2"/><circle cx="20" cy="20" r="15.8" fill="none" stroke="url(#${id}g)" stroke-width=".45" opacity=".7"/><text x="20" y="26.6" text-anchor="middle" font-family="Didot,'Bodoni 72','Bodoni MT','Playfair Display',Georgia,'Times New Roman',serif" font-size="19" font-weight="400" fill="url(#${id}g)">A</text><path d="M14.5 30.4h11" stroke="url(#${id}g)" stroke-width=".5" opacity=".8"/></svg>`; };

  function mount() {
    if (document.querySelector(".chat-fab")) return;
    const fab = document.createElement("div"); fab.className = "chat-fab no-print";
    fab.innerHTML = `<button type="button" class="open" aria-expanded="false" aria-controls="chatPanel">${avatar(40)}<span class="lbl">Ask AARON AI</span></button>`;
    const panel = document.createElement("section"); panel.className = "chat-panel no-print"; panel.id = "chatPanel"; panel.hidden = true; panel.setAttribute("aria-label", "AARON assistant");
    panel.innerHTML = `<div class="chat-head">${avatar(34)}<div style="flex:1;min-width:0"><b>AARON assistant</b><small id="chatMode">Guide mode · usually instant</small></div><a class="icon-btn" href="${waLink()}" target="_blank" rel="noopener" title="Talk to AARON on WhatsApp" aria-label="WhatsApp">☎</a><button class="icon-btn" type="button" data-x aria-label="Close assistant">✕</button></div>
      <div class="chat-log" id="chatLog" role="log" aria-live="polite"></div>
      <div class="chat-quick" id="chatQuick"><button type="button" class="contact" data-contact><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/></svg> Contact</button><span data-chips></span></div>
      <form class="chat-form" id="chatForm"><label class="sr-only" for="chatIn">Message</label><input id="chatIn" autocomplete="off" placeholder="Ask about plans, venues, tickets…" maxlength="500"><button type="submit" aria-label="Send"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>`;
    document.body.append(panel, fab);
    const log = panel.querySelector("#chatLog"), input = panel.querySelector("#chatIn"), openBtn = fab.querySelector(".open");
    let hist = []; try { hist = JSON.parse(sessionStorage.getItem("aaron-chat") || "[]"); } catch (e) {}
    const save = () => { try { sessionStorage.setItem("aaron-chat", JSON.stringify(hist.slice(-30))); } catch (e) {} };
    const add = (text, me, store = true) => { const b = document.createElement("div"); b.className = "bubble " + (me ? "me" : "bot"); b.innerHTML = me ? esc(text) : linkify(text); log.appendChild(b); log.scrollTop = log.scrollHeight; if (store) { hist.push({ me, text }); save(); } };
    const render = () => { log.innerHTML = ""; if (!hist.length) { const w = where(); add(w && w.role === "owner" ? "Hi Aaron. Ask me how the agency is doing, or how to edit, cancel or delete anything. I'll take you straight there." : w ? "Hi! I know your event's numbers. Ask how sales are going, what to do next, or for your Excel report, and I'll take you to the right page." : "Hi! I'm the AARON assistant. Ask me about plans, Riga venues, QR tickets or payments. For technical help I'll connect you with AARON on WhatsApp.", false); } else hist.forEach(m => add(m.text, m.me, false)); };
    const chips = () => { const w = where(), list = !w ? ["Which plan fits me?", "Find a club for 300 people", "How do the QR tickets work?", "Outdoor venues", "Email me an update"]
        : w.role === "owner" ? ["How are all events doing?", "How do I cancel an event?", "Add a venue", "Reset a customer's password", "Restore a deleted event"]
        : ["How are sales?", "What should I do next?", "Download my Excel report", "Who hasn't signed?", "Where do I make a poster?"];
      panel.querySelector("[data-chips]").innerHTML = list.map(x => `<button type="button" data-q="${esc(x)}">${esc(x)}</button>`).join(""); };
    const open = o => { panel.hidden = !o; openBtn.setAttribute("aria-expanded", o); if (o) { chips(); render(); setTimeout(() => input.focus(), 50); } };
    openBtn.addEventListener("click", () => open(panel.hidden));
    panel.querySelector("[data-x]").addEventListener("click", () => { open(false); openBtn.focus(); });
    panel.addEventListener("keydown", e => { if (e.key === "Escape") { open(false); openBtn.focus(); } });
    // Contact: say where we are taking them, then open WhatsApp with the founder
    const contact = () => {
      add("Contact", true);
      add(`You're going to WhatsApp now, where AARON answers personally (${WA_NICE}). If it didn't open, [tap here to message AARON](${waLink()}).`, false);
      window.open(waLink(), "_blank", "noopener");
    };
    document.querySelectorAll("[data-open-chat]").forEach(b => b.addEventListener("click", () => { open(true); if (b.dataset.openChat === "contact") contact(); }));
    const ask = async q => {
      q = q.trim(); if (!q) return; add(q, true); input.value = "";
      const t = document.createElement("div"); t.className = "bubble bot typing"; t.innerHTML = "<i></i><i></i><i></i>"; t.setAttribute("aria-label", "Typing"); log.appendChild(t); log.scrollTop = log.scrollHeight;
      const inApp = portalAnswer(q), local = inApp || localAnswer(q); const isHuman = /whatsapp|human|person|technical|contact|call/i.test(q);
      const ai = isHuman || inApp ? null : await aiAnswer(q, hist.slice(0, -1));
      await new Promise(r => setTimeout(r, ai ? 0 : 450));
      t.remove(); add(ai || local, false);
      if (ai) panel.querySelector("#chatMode").textContent = "Live AI · grounded in our guide";
    };
    panel.querySelector("#chatForm").addEventListener("submit", e => { e.preventDefault(); ask(input.value); });
    panel.querySelector("#chatQuick").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (b) ask(b.dataset.q); });
    log.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) { b.disabled = true; runAct(b.dataset.act, (t, me) => add(t, me)); return; } const l = e.target.closest('a[href^="#/"]'); if (l && window.innerWidth < 700) open(false); });
    panel.querySelector("[data-contact]").addEventListener("click", contact);
    api.open = (o = true) => open(o); api.contact = () => { open(true); contact(); };
  }
  const api = window.AARON_CHAT = { localAnswer, portalAnswer, waLink };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
