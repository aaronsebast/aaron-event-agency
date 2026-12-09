/* AARON · ticket shop (tickets.html?e=<event>) and "My tickets" (tickets.html?mine=1).
   Each guest gets a ticket with its own QR code; the code is a link to verify.html. */
(function () {
  "use strict";
  const t = (k, v) => I18N.t(k, v);
  const DAY = 864e5;
  /* the UTC time of a wall-clock time in a time zone (so the countdown is right for any event) */
  function zoned(date, time, tz) {
    const guess = Date.parse(date + "T" + (time || "00:00") + ":00Z");
    try { const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz || "Europe/Riga", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map(p => [p.type, p.value]));
      const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute); return guess - (asUtc - guess); } catch (e) { return guess - 2 * 36e5; }
  }
  const icsText = s => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const icsTime = ms => new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  document.addEventListener("DOMContentLoaded", async () => {
    const { $, $$, esc, eur2 } = A;
    const root = $("#shop"), sw = $("#langSw");
    const drawLang = rerender => { sw.innerHTML = I18N.switcher(); I18N.bind(sw, () => { drawLang(rerender); rerender(); }); };
    await A.ensureSeed();
    const qs = new URLSearchParams(location.search);
    const dateFmt = iso => new Date(iso + "T12:00:00Z").toLocaleDateString({ en: "en-GB", lv: "lv-LV", ru: "ru-RU" }[I18N.lang], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

    // "Email my tickets again": the backend only sends to the email saved on that order
    const resend = async (btn, code, email, links) => {
      if (!A.bridgeReady()) { A.toast(t("resendOff")); return; }
      btn.disabled = true; const r = await A.bridge({ action: "resendTickets", code, email, links }); btn.disabled = false;
      if (r.ok) A.toast(t("resendOk"), r.demoRouted ? t("resendDemo") : email); else A.toast(t("resendFail"), r.error || "");
    };

    /* ---------- My tickets ---------- */
    if (qs.get("mine")) {
      const drawMine = async () => {
        document.title = t("mine") + " · AARON"; const list = TICKETS.mine();
        const orders = list.filter((x, i) => x.o && x.email && list.findIndex(y => y.o === x.o) === i);
        root.innerHTML = `<section class="wrap" style="padding:44px 0 80px"><span class="eyebrow">${esc(t("mine"))}</span><h1 style="font-size:clamp(40px,6vw,72px);margin-top:14px">${esc(t("mine"))}</h1>
          ${list.length ? `<div class="grid g3" style="margin-top:28px">${list.map((x, i) => `<a class="card" href="${esc(x.url)}" style="color:inherit;display:flex;gap:16px;align-items:center"><div class="qr" data-q="${i}"></div><div style="min-width:0"><b>${esc(x.event)}</b><div class="small muted">${esc(x.date)} · ${esc(x.tier)} · ${esc(x.i)}</div><div class="tiny muted mono">${esc(x.t)}</div></div></a>`).join("")}</div>`
            : `<div class="card empty" style="margin-top:28px">${esc(t("mineEmpty"))} <a href="tickets.html?e=northern-lights">${esc(t("more"))} →</a></div>`}
          ${orders.length ? `<div class="card" style="margin-top:20px"><p class="small muted" style="margin:0 0 12px">${esc(t("resendHint"))}</p><div class="row">${orders.map((o, i) => `<button class="btn btn-sm btn-secondary" type="button" data-rs="${i}">${esc(t("resend"))} · ${esc(o.event)} · <span class="mono">${esc(o.o)}</span></button>`).join("")}</div></div>` : ""}</section>`;
        $$("[data-q]").forEach(el => { el.innerHTML = TICKETS.qrSvg(list[+el.dataset.q].url, { size: 96 }); });
        $$("[data-rs]").forEach(b => b.addEventListener("click", () => { const o = orders[+b.dataset.rs]; resend(b, o.o, o.email, list.filter(x => x.o === o.o).map(x => x.url)); }));
      };
      drawLang(drawMine); drawMine(); return;
    }

    /* ---------- the shop ---------- */
    const id = qs.get("e") || "northern-lights";
    let ws = A.getWs(id);
    if (!ws) { const no = () => { root.innerHTML = `<div class="wrap narrow"><div class="card empty" style="margin:80px auto"><h3>${esc(t("unavailable"))}</h3><p class="muted">${esc(t("unavailableText"))}</p><a class="btn btn-primary" href="tickets.html?e=northern-lights">Northern Lights Night</a></div></div>`; }; drawLang(no); no(); return; }
    const E = ws.event.event; document.title = E.name + " · Tickets";
    const cart = {}; let promo = null, step = "pick", buyer = { name: "", email: "", phone: "" }, last = null;
    const lineup = ws.event.bookings.slice().sort((a, b) => CORE.toMin(a.set[0]) - CORE.toMin(b.set[0])).map(b => b.act);
    const doorsAt = zoned(E.date, E.doors, E.tz || "Europe/Riga");
    // the organiser's look (Brand & look in their dashboard)
    const preview = qs.get("preview") === "1";
    const BR = () => (window.BRAND ? BRAND.get(ws).shop : { hero: "poster", countdown: true, stock: true, lineup: true });
    if (window.BRAND) BRAND.apply(BR(), { shop: true });
    if (preview) { const n = document.createElement("div"); n.className = "preview-note"; n.textContent = "PREVIEW"; document.body.appendChild(n); }
    let heroGL = null, bump = null;
    const heroKey = () => { const b = BR(); return [b.hero, b.cover, b.tagline, b.countdown, b.stock, b.lineup, b.motion, b.tilt, b.parallax].join("|"); };
    let drawnKey = "";
    const killHero = () => { if (heroGL) { heroGL.destroy(); heroGL = null; } const c = $("#poster"); if (c && c.dataset.gl) { const g = c.getContext("webgl"); const x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } };
    const startHero = () => {
      const b = BR(), c = $("#poster"); if (!c) return;
      if (b.hero === "particles" && window.MOTION) { heroGL = MOTION.particles(c, { auto: 5, seq: [0, 3, 2], accent: b.accent, gain: 1.25, size: innerWidth < 760 ? 3 : 2.6, count: innerWidth < 760 ? 3000 : 6500 }); if (heroGL) { c.dataset.gl = "1"; return; } }
      if (b.hero === "light" && document.documentElement.dataset.motion !== "off") { c.dataset.gl = "1"; FX.field(c, { intensity: .9 }); return; }
      FX.art(c, ws.id + E.name);
    };
    // 3D tilt toward the pointer and parallax on scroll, for the top of the shop
    const fineP = matchMedia("(pointer:fine)").matches;
    document.addEventListener("pointermove", e => { const h = e.target.closest && e.target.closest(".shop-hero.tiltable"); if (!h) return; const r = h.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; h.style.transform = `perspective(1200px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`; }, { passive: true });
    document.addEventListener("pointerout", e => { const h = e.target.closest && e.target.closest(".shop-hero.tiltable"); if (h && !h.contains(e.relatedTarget)) h.style.transform = ""; });
    addEventListener("scroll", () => { const h = $(".shop-hero.parallax .copy"); if (h) h.style.translate = `0 ${Math.min(120, scrollY * .25).toFixed(1)}px`; const bg = $(".shop-hero.parallax>*:first-child"); if (bg) bg.style.translate = `0 ${Math.min(160, scrollY * .4).toFixed(1)}px`; }, { passive: true });
    addEventListener("message", e => {
      if (e.origin !== location.origin || !e.data || e.data.type !== "aaron-brand" || !e.data.shop) return;
      ws.brand = Object.assign({}, ws.brand, { shop: e.data.shop }); BRAND.apply(BR(), { shop: true });
      if (heroKey() !== drawnKey) draw(); else if (heroGL) heroGL.setAccent(BR().accent);
    });
    // schema.org Event, so search engines can read the event (audit 6.3)
    const ld = document.createElement("script"); ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Event", name: E.name, startDate: new Date(doorsAt).toISOString(), eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: E.venue, address: { "@type": "PostalAddress", streetAddress: E.address || "", addressLocality: E.city || "Riga", addressCountry: "LV" } }, description: E.tagline || "", performer: lineup.map(n => ({ "@type": "PerformingGroup", name: n })),
      offers: A.tierStock(ws).map(s => ({ "@type": "Offer", name: s.name, price: s.price, priceCurrency: "EUR", availability: s.open ? "https://schema.org/InStock" : "https://schema.org/SoldOut", url: location.href })) });
    document.head.appendChild(ld);

    function totals() { const stock = A.tierStock(ws); const items = stock.filter(s => cart[s.name] > 0).map(s => ({ tier: s.name, qty: cart[s.name], price: s.price }));
      const sub = items.reduce((a, i) => a + i.qty * i.price, 0), disc = promo ? Math.round(sub * promo.pct) / 100 : 0; return { items, sub, disc, total: Math.max(0, sub - disc), n: items.reduce((a, i) => a + i.qty, 0), stock }; }
    function countdown() { const el = $("#cd"); if (!el) return; let d = Math.max(0, doorsAt - Date.now()); const dd = Math.floor(d / DAY); d -= dd * DAY; const h = Math.floor(d / 36e5); d -= h * 36e5; const m = Math.floor(d / 6e4);
      el.innerHTML = [[dd, t("days")], [h, t("hours")], [m, t("minutes")]].map(([v, l]) => `<div class="kpi" style="text-align:center;padding:12px 16px;min-width:86px"><div class="v" style="margin:0">${String(v).padStart(2, "0")}</div><div class="n">${esc(l)}</div></div>`).join(""); }
    function summary(tt, extra) {
      return `<aside class="card sum lift" aria-label="${esc(t("order"))}"><h4>${esc(t("order"))}</h4>${tt.items.length ? tt.items.map(i => `<div class="row" style="justify-content:space-between;padding:8px 0"><span>${i.qty} × ${esc(i.tier)}</span><span>${eur2(i.qty * i.price)}</span></div>`).join("") : `<p class="small muted">${esc(t("noTickets"))}</p>`}
        ${step === "pick" ? (promo ? `<div class="row" style="justify-content:space-between;color:var(--ok);padding:6px 0"><span>${esc(t("code"))} ${esc(promo.code)} (−${promo.pct}%) <button class="btn btn-xs btn-ghost" id="rmpc">${esc(t("remove"))}</button></span><span>−${eur2(tt.disc)}</span></div>`
          : `<form id="pc" class="row" style="margin-top:8px;flex-wrap:nowrap"><label class="sr-only" for="pci">${esc(t("promo"))}</label><input class="input" id="pci" placeholder="${esc(t("promo"))}" style="height:40px;text-transform:uppercase" aria-describedby="pcm"><button class="btn btn-sm btn-secondary">${esc(t("apply"))}</button></form><div class="msg bad tiny" id="pcm" role="alert"></div>`)
          : promo ? `<div class="row" style="justify-content:space-between;color:var(--ok)"><span>${esc(t("code"))} ${esc(promo.code)}</span><span>−${eur2(tt.disc)}</span></div>` : ""}
        <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);margin-top:8px;padding-top:14px;font-size:19px;font-weight:700"><span>${esc(t("total"))}</span><span>${eur2(tt.total)}</span></div><div class="tiny muted">${esc(t("vat"))} ${eur2(tt.total - tt.total / 1.21)}</div>${extra}</aside>`;
    }
    const evStatus = () => (ws && ws.status && ws.status !== "active" ? ws.status : A.eventStatus ? A.eventStatus(id) : "active");
    function draw() {
      const st = evStatus();
      if ((st === "cancelled" || st === "deleted") && step !== "done") {
        killHero(); root.innerHTML = `<div class="wrap"><div class="card shop-closed" role="status"><span class="badge bad"><i></i>${st === "deleted" ? "Removed" : "Cancelled"}</span><h1 style="margin-top:14px;font-size:clamp(32px,5vw,54px)">${esc(E.name)} ${st === "deleted" ? "is no longer available" : "has been cancelled"}</h1>
          <p class="lead">${ws && ws.statusReason ? esc(ws.statusReason.replace(/[.\s]+$/, "")) + ". " : ""}If you bought a ticket, you'll get your money back in full, and we've emailed you about it. Tickets for this event no longer work at the door.</p><div class="row" style="justify-content:center;margin-top:18px"><a class="btn btn-secondary" href="tickets.html?mine=1">My tickets</a><a class="btn btn-ghost" href="./">AARON home</a></div></div></div>`;
        return;
      }
      const tt = totals();
      const b = BR(), cover = window.BRAND ? BRAND.safeCover(b.cover) : "", tag = b.tagline || E.tagline || "", still = document.documentElement.dataset.motion === "off";
      const heroBg = b.hero === "image" && cover ? `<div class="cover" style="background-image:url('${cover}')"></div>` : b.hero === "plain" ? '<div class="plain"></div>' : '<canvas id="poster"></canvas>';
      killHero(); drawnKey = heroKey();
      root.innerHTML = `<section class="hero" style="padding:0"><div class="wrap" style="padding-top:28px">
        <div class="shop-hero ${b.tilt && fineP && !still ? "tiltable" : ""} ${b.parallax && !still ? "parallax" : ""}" style="background:radial-gradient(120% 90% at 70% 0%,#1A1830,#07070C)">${heroBg}
          <div class="copy"><span class="eyebrow">${esc(E.genre || "Live event")} · ${esc(E.city || "Riga")}</span><h1 style="font-size:clamp(38px,6.6vw,92px);margin-top:12px">${esc(E.name)}</h1>${tag ? `<p class="lead" style="max-width:720px;margin:12px 0 0">${esc(tag)}</p>` : ""}</div></div>
        <div class="row" style="justify-content:space-between;margin-top:20px;gap:16px"><div class="row" style="gap:10px 22px;color:var(--ink2);font-weight:500"><span>📅 ${esc(dateFmt(E.date))}</span><span>🕘 ${esc(t("doors"))} ${esc(E.doors)}</span><span>📍 ${esc(A.place(E))}</span></div>${b.countdown ? '<div class="row" id="cd" aria-label="Countdown"></div>' : ""}</div>
        ${lineup.length && b.lineup ? `<div class="chips" style="margin-top:14px">${lineup.map(a => `<span class="chip" style="cursor:default">${esc(a)}</span>`).join("")}</div>` : ""}</div></section>
      <div class="wrap" style="padding-top:34px;padding-bottom:80px">${step === "pick" ? `<div class="shop"><div><h2 style="font-size:clamp(28px,3.4vw,40px);margin-bottom:18px">${esc(t("choose"))}</h2>${tt.stock.map(s => `<div class="tier ${cart[s.name] ? "sel" : ""} ${s.open ? "" : "off"}"><div class="info"><b style="font-size:17px">${esc(s.name)}</b><div class="small muted">${esc((t("tiers") || {})[s.name] || "")}</div><div class="tiny" style="margin-top:4px;color:${s.left < 30 && s.open && b.stock ? "var(--warn)" : "var(--muted)"}">${s.open ? (s.left < 30 && b.stock ? esc(t("onlyLeft", { n: s.left })) : esc(t("available"))) : s.left <= 0 ? esc(t("soldOut")) : esc(t("notOnSale"))}</div></div><div class="price">${eur2(s.price)}</div>${s.open ? `<div class="stepq"><button type="button" data-q="${esc(s.name)}" data-d="-1" aria-label="− ${esc(s.name)}">−</button><b aria-live="polite">${cart[s.name] || 0}</b><button type="button" data-q="${esc(s.name)}" data-d="1" aria-label="+ ${esc(s.name)}">+</button></div>` : ""}</div>`).join("")}
          <p class="tiny muted" style="margin-top:14px">${esc(t("inclVat"))}</p></div>
        ${summary(tt, `<button class="btn btn-primary btn-lg" style="width:100%;margin-top:14px" id="next" ${tt.n ? "" : "disabled"}>${esc(t("cont"))}</button>`)}</div>`
      : step === "details" ? `<div class="shop"><form class="card" id="df" novalidate><h2 style="font-size:28px">${esc(t("details"))}</h2><p class="muted small">${esc(t("sentTo"))}</p><div class="form-grid" style="margin-top:14px"><div class="field full"><label for="bn">${esc(t("fullName"))}</label><input id="bn" autocomplete="name" value="${esc(buyer.name)}" required></div><div class="field"><label for="be">${esc(t("email"))}</label><input id="be" type="email" autocomplete="email" value="${esc(buyer.email)}" required></div><div class="field"><label for="bp">${esc(t("phone"))}</label><input id="bp" type="tel" autocomplete="tel" value="${esc(buyer.phone)}"></div></div>
          <label class="check" style="margin-top:16px"><input type="checkbox" id="bt"> ${esc(t("agree"))}</label><label class="check" style="margin-top:10px"><input type="checkbox" id="bm"> ${esc(t("news"))}</label><div class="msg bad" id="dm" role="alert"></div>
          <div class="row" style="margin-top:14px"><button type="button" class="btn btn-secondary" id="back">${esc(t("back"))}</button><span class="spacer"></span><button type="submit" class="btn btn-primary btn-lg">${esc(t("toPay"))}</button></div></form>${summary(tt, "")}</div>`
      : step === "pay" ? `<div class="shop"><div class="card"><div class="row" style="margin-bottom:16px"><h2 style="font-size:28px;flex:1">${esc(t("payment"))}</h2><button type="button" class="btn btn-sm btn-secondary" id="back">${esc(t("back"))}</button></div><div id="pay"></div></div>${summary(tt, `<p class="small muted" style="margin:12px 0 0">${esc(t("ticketsFor"))} <b>${esc(buyer.name)}</b> · ${esc(buyer.email)}</p>`)}</div>` : ""}
      ${step === "done" ? doneHTML() : ""}</div>`;
      startHero(); countdown();
      if (bump) { const q = $(`[data-q="${CSS.escape(bump)}"]`); const v = q && q.parentElement.querySelector("b"); if (v) { v.classList.add("bump"); setTimeout(() => v.classList.remove("bump"), 260); } bump = null; }
      $$("[data-q]").forEach(b => b.addEventListener("click", () => { const s = tt.stock.find(x => x.name === b.dataset.q); const n = Math.max(0, Math.min((cart[s.name] || 0) + +b.dataset.d, s.left, 10 - (tt.n - (cart[s.name] || 0)))); cart[s.name] = n; bump = s.name; draw(); $(`[data-q="${CSS.escape(s.name)}"][data-d="${b.dataset.d}"]`)?.focus(); }));
      $("#pc")?.addEventListener("submit", e => { e.preventDefault(); const c = $("#pci").value.trim().toUpperCase(); const p = ws.promo.codes.find(x => x.code === c); if (!p) { $("#pcm").textContent = t("badCode"); $("#pci").setAttribute("aria-invalid", "true"); return; } promo = p; draw(); });
      $("#rmpc")?.addEventListener("click", () => { promo = null; draw(); });
      $("#next")?.addEventListener("click", () => { step = "details"; draw(); scrollTo({ top: $(".shop").offsetTop - 90, behavior: "smooth" }); });
      $("#back")?.addEventListener("click", () => { step = step === "pay" ? "details" : "pick"; draw(); });
      $("#df")?.addEventListener("submit", e => { e.preventDefault(); buyer = { name: $("#bn").value.trim(), email: $("#be").value.trim().toLowerCase(), phone: $("#bp").value.trim(), news: $("#bm").checked };
        $$("#df input").forEach(i => i.removeAttribute("aria-invalid"));
        const bad = buyer.name.length < 2 ? ["#bn", t("errName")] : !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(buyer.email) ? ["#be", t("errEmail")] : !$("#bt").checked ? ["#bt", t("errAgree")] : null;
        if (bad) { $(bad[0]).setAttribute("aria-invalid", "true"); $(bad[0]).focus(); $("#dm").textContent = bad[1]; return; }
        step = "pay"; draw(); });
      if (step === "pay") PAY.mount($("#pay"), { amount: tt.total, payer: buyer.name, t: t("pay"), onPaid: info => place(tt, info) });
      if (step === "done") paintTickets();
      if (st === "paused") { root.querySelectorAll("[data-q], #toPay, #next, .pay-go").forEach(b => { b.disabled = true; }); const n = document.createElement("div"); n.className = "note-bar warn"; n.setAttribute("role", "status"); n.style.margin = "16px 0"; n.innerHTML = "<b>Ticket sales are paused for a moment.</b> Please check back soon."; const h = root.querySelector(".shop-hero"); (h ? h.parentElement : root).insertBefore(n, h ? h.nextSibling : root.firstChild); }
    }
    async function place(tt, info) {
      ws = A.getWs(id);   // re-read in case the organiser changed anything
      if (!ws || evStatus() !== "active") { A.toast("Sales are closed", "This event isn't selling tickets right now. Nothing was charged.", 6000); step = "pick"; draw(); return; }
      const order = { id: A.uid("ord"), code: A.orderCode(), at: A.stamp(), items: tt.items, subtotal: tt.sub, discount: tt.disc, promo: promo?.code || "", total: tt.total, buyer, method: info.method, status: "paid", checkedIn: 0, demo: true };
      order.tickets = TICKETS.makeTickets(order);
      for (const tk of order.tickets) { tk.url = await TICKETS.verifyUrl(TICKETS.payloadFor(ws, order, tk), location); TICKETS.remember({ t: tk.id, url: tk.url, event: E.name, date: E.date, tier: tk.tier, i: tk.n + "/" + tk.of, holder: buyer.name, o: order.code, email: buyer.email }); }
      A.addOrder(ws, order); if (promo) { const p = ws.promo.codes.find(x => x.code === promo.code); if (p) p.uses = (p.uses || 0) + 1; }
      let mail = "none";
      if (A.bridgeReady()) { const r = await A.bridge({ action: "order", event: E.name, eventId: ws.id, date: E.date, venue: A.place(E), doors: E.doors, order: { ...order, links: order.tickets.map(x => x.url) } }); mail = r.ok ? "sent" : "failed"; }
      A.saveWs(ws); last = { order, mail }; step = "done"; draw(); scrollTo({ top: 0, behavior: "smooth" });
    }
    function doneHTML() {
      const { order } = last;
      return `<div style="padding:10px 0 20px"><div class="center" style="margin-bottom:28px"><span class="badge ok" style="font-size:14px"><i></i>${esc(t("paid"))}</span><h2 style="margin-top:16px">${esc(t("going"))} <span class="it">${esc(E.name)}</span></h2><p class="muted" style="max-width:620px;margin:12px auto 0">${esc(t("each"))}</p></div>
        <div class="grid" style="gap:28px">${order.tickets.map((tk, i) => `<article class="ticket" aria-label="${esc(t("vTicket"))} ${tk.n}/${tk.of}"><div class="top"><div class="row"><b style="font-size:12px;letter-spacing:.14em;color:var(--cyan)">${esc(t("admit"))} · ${esc(tk.tier)}</b><span class="spacer"></span><span class="mono small">${tk.n}/${tk.of}</span></div><h3 style="font-family:var(--display);font-weight:800;font-size:clamp(26px,4vw,38px);margin-top:12px">${esc(E.name)}</h3><p style="margin:6px 0 0;color:var(--ink2)">${esc(dateFmt(E.date))} · ${esc(t("doors"))} ${esc(E.doors)}<br>${esc(A.place(E))}</p></div>
          <div class="perf"></div><div class="bot"><div class="qr" data-tq="${i}"></div><div style="flex:1;min-width:200px"><div class="small muted">${esc(t("vHolder"))}</div><b style="font-size:18px">${esc(order.buyer.name)}</b><div class="small muted" style="margin-top:10px">${esc(t("vOrder"))}</div><b class="mono">${esc(order.code)}</b><div class="tid" style="margin-top:10px">${esc(tk.id)}</div><a class="tiny" href="${esc(tk.url)}" target="_blank" rel="noopener">${esc(t("vTicket"))} ↗</a></div></div></article>`).join("")}</div>
        <div class="row no-print" style="justify-content:center;margin-top:28px"><button class="btn btn-secondary" id="ics">${esc(t("cal"))}</button><button class="btn btn-secondary" id="prt">${esc(t("print"))}</button><button class="btn btn-secondary" type="button" id="resend">${esc(t("resend"))}</button><a class="btn btn-ghost" href="tickets.html?mine=1">${esc(t("mine"))}</a><a class="btn btn-primary" href="tickets.html?e=${encodeURIComponent(ws.id)}">${esc(t("more"))}</a></div></div>`;
    }
    function paintTickets() {
      $$("[data-tq]").forEach(el => { const tk = last.order.tickets[+el.dataset.tq]; el.innerHTML = TICKETS.qrSvg(tk.url, { size: 184, label: "QR code for ticket " + tk.id }); });
      $("#prt")?.addEventListener("click", () => print());
      $("#resend")?.addEventListener("click", e => resend(e.currentTarget, last.order.code, last.order.buyer.email, last.order.tickets.map(x => x.url)));
      $("#ics")?.addEventListener("click", () => {
        const end = E.curfew ? zoned(E.curfew < E.doors ? A.addDays(E.date, 1) : E.date, E.curfew, E.tz) : doorsAt + 6 * 36e5;
        A.download(ws.id + ".ics", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AARON//Tickets//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + last.order.code + "@aaron-event-agency", "DTSTAMP:" + icsTime(Date.now()), "DTSTART:" + icsTime(doorsAt), "DTEND:" + icsTime(end),
          "SUMMARY:" + icsText(E.name), "LOCATION:" + icsText(A.place(E)), "DESCRIPTION:" + icsText("Order " + last.order.code + ". Show your QR codes at the door."), "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n", "text/calendar");
      });
    }
    drawLang(draw); draw(); setInterval(countdown, 30000);
    // live: the owner or organiser changed this event (another tab, or another device through Google)
    if (window.LIVE) { LIVE.watching = [id]; LIVE.on(({ keys }) => {
      if (!keys.some(k => k === A.wsKey(id) || k === "aaron-site")) return;
      const fresh = A.getWs(id);
      if (!fresh) { ws = { ...ws, status: "deleted" }; step = "pick"; draw(); return; }
      if (step === "pick" || evStatus() !== "active" || (fresh.status && fresh.status !== "active")) { location.reload(); return; }
      A.toast("This event was just updated", "Prices or details may have changed. Your order is checked again before payment.", 5000);
    }); }
    if (!preview && window.BRAND && BR().loader) BRAND.shopIntro(ws.id, E.name);
  });
})();
