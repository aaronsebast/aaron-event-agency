/* AARON · home page: plans, venue teaser, demo QR and motion. */
(function () {
  "use strict";
  const PLANS = {
    essentials: { name: "Essentials", price: 290, blurb: "Club nights and smaller shows, up to 300 guests.", features: ["All 8 AI agents", "Ticket shop with a QR code per guest", "Riga venue directory and AI booking request", "Contract and rider reminders", "Manual, semi or fully automated"] },
    studio: { name: "Studio", price: 590, blurb: "Concerts and bigger nights, up to 1,500 guests.", features: ["Everything in Essentials", "Sponsor pipeline with AI pitches", "Daily report and event-day final report", "Google Sheet ledger and Gmail sending", "Ticket shop in EN, LV and RU"] },
    signature: { name: "Signature", price: 1190, blurb: "Large venues and multi-room events, up to 6,000 guests.", features: ["Everything in Studio", "Several stages and run-of-shows", "Direct WhatsApp line to the founder", "Custom agents (coming soon)", "Onboarding call"] },
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  document.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("plans").innerHTML = Object.entries(PLANS).map(([k, p], i) => `
      <div class="plan reveal ${i === 1 ? "feat" : ""}"><h3>${p.name}</h3><p class="muted small" style="margin:0">${p.blurb}</p>
        <div class="price">€${p.price.toLocaleString("en-US")} <small>per event + VAT</small></div>
        <ul>${p.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
        <a class="btn ${i === 1 ? "btn-primary" : "btn-secondary"} btn-lg" href="app.html#/buy/${k}">Choose ${p.name}</a></div>`).join("");
    document.getElementById("yr").textContent = new Date().getFullYear();
    const pick = ["hanzas-perons", "kanepes", "ala", "mezaparks-green", "neon-dock", "skyline"].map(VENUES.byId).filter(Boolean);
    document.getElementById("vteaser").innerHTML = pick.map(v => `<a class="vcard reveal" href="venues.html#${v.id}"><div class="vart"><canvas data-art="${v.id}" data-label="${esc(VENUES.TYPES[v.type])}"></canvas><span class="vt badge ${v.kind === "sample" ? "demo" : "line"}">${v.kind === "sample" ? "Sample" : "Listed"}</span></div>
      <div class="vbody"><h4>${esc(v.name)}</h4><div class="vmeta"><span>${esc(VENUES.TYPES[v.type])}</span><span>${esc(v.area)}</span><span>up to ${v.capacity.toLocaleString("en-US")}</span></div><div class="vfoot"><span class="vprice">${VENUES.rateText(v)}</span><span class="tiny muted">${esc(VENUES.rateLabel(v))}</span></div></div></a>`).join("");
    FX.init();
    FX.field(document.getElementById("fx"));
    document.querySelectorAll("canvas[data-art]").forEach(c => FX.art(c, c.dataset.art, { label: c.dataset.label }));
    // a signed sample ticket, so visitors can scan the hero QR with their phone
    try {
      const sample = { v: 1, t: "TKDEMO2026NL", o: "AR-DEMO-0001", e: "northern-lights", n: "Northern Lights Night", d: "2026-12-19", dr: "21:00", vn: "Hall Saule, Riga", tz: "Europe/Riga", tr: "VIP", h: "Demo Guest", i: "1/2" };
      const url = await TICKETS.verifyUrl(sample, location);
      document.getElementById("heroQr").innerHTML = TICKETS.qrSvg(url, { size: 116, label: "Demo ticket QR code" });
    } catch (e) {}
  });
})();
