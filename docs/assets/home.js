/* AARON · home page: plans (with the launch offer), venue teaser and list, demo QR and motion. */
(function () {
  "use strict";
  const PLANS = {
    essentials: { name: "Essentials", price: 99, off: 25, blurb: "Club nights and smaller shows, up to 300 guests.", features: ["All 8 AI agents", "Ticket shop with a QR code per guest", "Riga venue directory and AI booking request", "Contract and rider reminders", "Manual, semi or fully automated"] },
    studio: { name: "Studio", price: 199, off: 50, blurb: "Concerts and bigger nights, up to 1,500 guests.", features: ["Everything in Essentials", "Sponsor pipeline with AI pitches", "Daily report and event-day final report", "Google Sheet ledger and Gmail sending", "Ticket shop in EN, LV and RU"] },
    signature: { name: "Signature", price: 399, off: 75, blurb: "Large venues and multi-room events, up to 6,000 guests.", features: ["Everything in Studio", "Several stages and run-of-shows", "Direct WhatsApp line to the founder", "Custom agents (coming soon)", "Onboarding call"] },
  };
  // launch offer: the usual price is crossed out, the offer price is what you pay
  const was = p => Math.round(p.price / (1 - p.off / 100));
  const money = n => "€" + n.toLocaleString("en-US");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  document.addEventListener("DOMContentLoaded", async () => {
    // the intro starts counting straight away, while the rest of the page is built behind it
    const intro = window.MOTION ? MOTION.loader() : Promise.resolve();
    document.getElementById("plans").innerHTML = Object.entries(PLANS).map(([k, p], i) => `
      <div class="plan reveal ${i === 1 ? "feat" : ""}"><span class="badge primary tag">−${p.off}% · <span>launch offer</span></span><h3>${p.name}</h3><p class="muted small" style="margin:0">${p.blurb}</p>
        <div class="small muted" style="margin-bottom:-6px"><s>${money(was(p))}</s> · <span>you save</span> ${money(was(p) - p.price)}</div>
        <div class="price">${money(p.price)} <small>per event + VAT</small></div>
        <ul>${p.features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
        <a class="btn ${i === 1 ? "btn-primary" : "btn-secondary"} btn-lg" href="app.html#/buy/${k}" data-cursor="Choose">Choose ${p.name}</a></div>`).join("");
    document.getElementById("yr").textContent = new Date().getFullYear();
    const pick = ["hanzas-perons", "kanepes", "ala", "mezaparks-green", "neon-dock", "skyline"].map(VENUES.byId).filter(Boolean);
    document.getElementById("vteaser").innerHTML = pick.map(v => `<a class="vcard reveal" href="venues.html#${v.id}" data-cursor="View"><div class="vart"><canvas data-art="${v.id}" data-label="${esc(VENUES.TYPES[v.type])}"></canvas><span class="vt badge ${v.kind === "sample" ? "demo" : "line"}">${v.kind === "sample" ? "Sample" : "Listed"}</span></div>
      <div class="vbody"><h4>${esc(v.name)}</h4><div class="vmeta"><span>${esc(VENUES.TYPES[v.type])}</span><span>${esc(v.area)}</span><span>up to ${v.capacity.toLocaleString("en-US")}</span></div><div class="vfoot"><span class="vprice">${VENUES.rateText(v)}</span><span class="tiny muted">${esc(VENUES.rateLabel(v))}</span></div></div></a>`).join("");
    // every venue in one simple table, so visitors see what is available without leaving the page
    const T = VENUES.TYPES, all = VENUES.list.slice().sort((a, b) => a.type.localeCompare(b.type) || b.capacity - a.capacity);
    document.getElementById("vcounts").innerHTML = Object.keys(T).map(k => [k, all.filter(v => v.type === k).length]).filter(x => x[1]).map(([k, n]) => `<span class="badge line">${n} · <span>${esc(T[k])}</span></span>`).join("");
    document.getElementById("vall").innerHTML = all.map(v => `<tr><td><a href="venues.html#${v.id}">${esc(v.name)}</a>${v.kind === "sample" ? ' <span class="badge demo">Sample</span>' : ""}</td><td>${esc(T[v.type])}</td><td>${esc(v.area)}</td><td>${v.capacity.toLocaleString("en-US")}</td><td>${VENUES.rateText(v)}</td></tr>`).join("");
    FX.init();
    FX.field(document.getElementById("fx"));
    if (window.MOTION) {
      MOTION.init();
      const stage = MOTION.particles(document.getElementById("stage"), { anchors: [...document.querySelectorAll("[data-shape]")] });
      if (stage) document.body.classList.add("has-stage"); else document.getElementById("stage")?.remove();
      MOTION.fly(document.getElementById("agents"));
      intro.then(() => document.body.classList.add("ready"));
    }
    document.querySelectorAll("canvas[data-art]").forEach(c => FX.art(c, c.dataset.art, { label: c.dataset.label }));
    // a signed sample ticket, so visitors can scan the hero QR with their phone
    try {
      const sample = { v: 1, t: "TKDEMO2026NL", o: "AR-DEMO-0001", e: "northern-lights", n: "Northern Lights Night", d: "2026-12-19", dr: "21:00", vn: "Hall Saule, Riga", tz: "Europe/Riga", tr: "VIP", h: "Demo Guest", i: "1/2" };
      const url = await TICKETS.verifyUrl(sample, location);
      document.getElementById("heroQr").innerHTML = TICKETS.qrSvg(url, { size: 116, label: "Demo ticket QR code" });
    } catch (e) {}
  });
})();
