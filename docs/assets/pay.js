/* AARON · checkout UI. SIMULATED: nothing is charged and card details never leave the page.
   PAY.mount(el, { amount, label, payer, onPaid, t })
   - Card: a live 3D card preview (flips for the security code), brand detection, Luhn and
     expiry checks, then an animated "bank → 3-D Secure → approved" sequence.
   - Apple Pay / Google Pay: a demo wallet sheet that slides up and confirms with a tap.
   - PayPal and bank link: one-tap demo redirects.
   For a real launch, swap finish() for Stripe Payment Element or Montonio; the rest stays. */
(function () {
  "use strict";
  const PAY = window.PAY = {};
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => "€" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const EN = { card: "Card", apple: "Apple Pay", google: "Google Pay", paypal: "PayPal", bank: "Bank link", number: "Card number", expiry: "Expiry (MM/YY)", cvc: "Security code", name: "Name on card",
    pay: "Pay", processing: "Processing", s1: "Contacting your bank", s2: "Secure check (3-D Secure)", s3: "Approved", paid: "Payment approved",
    errNum: "That card number doesn't look right.", errExp: "Check the expiry date.", errCvc: "The security code should be {n} digits.", errName: "Add the name on the card.",
    walletHint: "Confirm on your phone or computer", walletConfirm: "Confirm with fingerprint or face", bankPick: "Your bank", bankGo: "Continue to your bank", demo: "Demo checkout: no money is taken and card details never leave this page.",
    testCard: "Use test card", secure: "Encrypted in a real launch by the payment provider" };
  const ICON = {
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg>',
    apple: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8C7 7.3 5.5 8.2 4.7 9.7c-1.6 2.8-.4 7 1.2 9.2.8 1.1 1.7 2.3 2.9 2.3 1.1 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2c.9-1.3 1.2-2.5 1.2-2.6 0 0-2.4-.9-2.4-3.8zM14.1 5.6c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3z"/></svg>',
    google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6L6.4 14z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9z"/></svg>',
    paypal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.2 21.5H3.8L6.6 3h6.6c3.7 0 5.6 1.9 5 5.2-.6 3.6-3 5.3-6.6 5.3H9.4l-1 6.2-.2 1.8zm3-10.7h1.5c1.8 0 3-.7 3.3-2.5.2-1.5-.6-2.3-2.4-2.3h-1.4l-1 4.8z"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/></svg>',
  };
  const luhn = n => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return n.length >= 12 && s % 10 === 0; };
  const brandOf = n => /^3[47]/.test(n) ? "American Express" : /^4/.test(n) ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^(5018|5020|5038|6304|6759|676[1-3]|67)/.test(n) ? "Maestro" : /^6(011|5)/.test(n) ? "Discover" : n ? "Card" : "";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 50 : ms));

  PAY.confetti = () => {
    if (reduce) return; const c = document.createElement("canvas"); c.className = "confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext("2d"), cols = ["#FF5CC8", "#8B7DFF", "#3FE6E0", "#B6F36A", "#FFB547"];
    const P = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .45, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4, r: Math.random() * 6 + 3, c: cols[Math.floor(Math.random() * 5)], a: Math.random() * 6 }));
    let f = 0; const tick = () => { x.clearRect(0, 0, c.width, c.height); P.forEach(p => { p.vy += .45; p.x += p.vx; p.y += p.vy; p.a += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); }); if (++f < 140) requestAnimationFrame(tick); else c.remove(); }; tick();
  };

  PAY.mount = (el, { amount, label, payer = "", onPaid, t = {} } = {}) => {
    const L = Object.assign({}, EN, t); label = label || L.pay;
    let m = "card", busy = false;
    const methods = ["card", "apple", "google", "paypal", "bank"];
    const shell = () => {
      el.innerHTML = `<div class="pay">
        <div class="paytabs" role="radiogroup" aria-label="Payment method">${methods.map(k => `<button type="button" class="paytab" role="radio" aria-checked="${k === m}" data-m="${k}">${ICON[k]}<span>${esc(L[k])}</span></button>`).join("")}</div>
        <div class="paybody" id="payBody" aria-live="polite"></div>
        <div class="demo-note" style="margin-top:16px"><span aria-hidden="true">⚠</span><span>${esc(L.demo)}</span></div></div>`;
      el.querySelectorAll(".paytab").forEach(b => b.addEventListener("click", () => { if (busy) return; m = b.dataset.m; shell(); }));
      el.querySelector(".paytabs").addEventListener("keydown", e => { if (!/Arrow(Left|Right)/.test(e.key)) return; const i = methods.indexOf(m) + (e.key === "ArrowRight" ? 1 : -1); m = methods[(i + methods.length) % methods.length]; shell(); el.querySelector(`[data-m="${m}"]`).focus(); });
      body(el.querySelector("#payBody"));
    };
    const body = B => {
      if (m === "card") {
        B.innerHTML = `<div class="ccard-stage" aria-hidden="true"><div class="ccard" id="ccard" data-brand=""><div class="face front"><div class="cbrand" id="cvBrand"></div><div class="chip"></div><div class="cnum" id="cvNum">•••• •••• •••• ••••</div><div class="cfoot"><div><small>Card holder</small><b id="cvName">${esc(payer || "YOUR NAME")}</b></div><div><small>Expires</small><b id="cvExp">MM/YY</b></div></div></div>
          <div class="face back"><div class="strip"></div><div class="cvcbox"><small style="opacity:.7">CVC</small><span id="cvCvc">•••</span></div></div></div></div>
          <form class="form-grid" id="ccf" novalidate autocomplete="on">
            <div class="field full"><label for="ccn">${esc(L.number)}</label><input id="ccn" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23" aria-describedby="ccMsg"></div>
            <div class="field"><label for="cce">${esc(L.expiry)}</label><input id="cce" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"></div>
            <div class="field"><label for="ccc">${esc(L.cvc)}</label><input id="ccc" inputmode="numeric" autocomplete="cc-csc" placeholder="CVC" maxlength="4"></div>
            <div class="field full"><label for="cch">${esc(L.name)}</label><input id="cch" autocomplete="cc-name" value="${esc(payer)}"></div>
            <div class="full"><div class="msg bad" id="ccMsg" role="alert"></div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;margin-top:6px" id="payBtn">${esc(label)} ${money(amount)}</button>
            <p class="tiny muted center" style="margin:10px 0 0"><button type="button" class="btn btn-xs btn-ghost" id="testCard">${esc(L.testCard)} 4242 4242 4242 4242</button></p></div>
          </form>`;
        const $ = s => B.querySelector(s), card = $("#ccard");
        const num = $("#ccn"), exp = $("#cce"), cvc = $("#ccc"), nm = $("#cch");
        const sync = () => {
          const d = num.value.replace(/\D/g, ""), amex = /^3[47]/.test(d), br = brandOf(d);
          const fmt = amex ? d.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, (x, a, b, c) => [a, b, c].filter(Boolean).join(" ")) : d.replace(/(\d{4})(?=\d)/g, "$1 ");
          const shown = (d + "•".repeat(Math.max(0, (amex ? 15 : 16) - d.length))).slice(0, amex ? 15 : 16);
          $("#cvNum").textContent = amex ? shown.replace(/^(.{4})(.{6})(.{5})$/, "$1 $2 $3") : shown.replace(/(.{4})(?=.)/g, "$1 ");
          $("#cvBrand").textContent = br === "Card" ? "" : br; card.dataset.brand = br;
          $("#cvName").textContent = (nm.value || "YOUR NAME").toUpperCase(); $("#cvExp").textContent = exp.value || "MM/YY"; $("#cvCvc").textContent = cvc.value ? "•".repeat(cvc.value.length) : "•••";
          return fmt;
        };
        num.addEventListener("input", () => { num.value = sync(); card.style.setProperty("--shine", (num.value.length * 6 - 60) + "%"); num.removeAttribute("aria-invalid"); });
        exp.addEventListener("input", () => { const d = exp.value.replace(/\D/g, "").slice(0, 4); exp.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; sync(); exp.removeAttribute("aria-invalid"); });
        cvc.addEventListener("input", () => { cvc.value = cvc.value.replace(/\D/g, ""); sync(); cvc.removeAttribute("aria-invalid"); });
        nm.addEventListener("input", sync);
        cvc.addEventListener("focus", () => card.classList.add("flip")); cvc.addEventListener("blur", () => card.classList.remove("flip"));
        $("#testCard").addEventListener("click", () => { num.value = "4242 4242 4242 4242"; const y = (new Date().getFullYear() + 3) % 100; exp.value = "12/" + String(y).padStart(2, "0"); cvc.value = "123"; if (!nm.value) nm.value = payer || "Demo Guest"; sync(); });
        sync();
        $("#ccf").addEventListener("submit", e => {
          e.preventDefault(); if (busy) return;
          const d = num.value.replace(/\D/g, ""), [mm, yy] = exp.value.split("/").map(Number), c = cvc.value.replace(/\D/g, ""), amex = /^3[47]/.test(d);
          const now = new Date(), ex = new Date(2000 + (yy || 0), mm || 0, 1);
          [num, exp, cvc, nm].forEach(i => i.removeAttribute("aria-invalid"));
          const bad = !luhn(d) ? [num, L.errNum] : !(mm >= 1 && mm <= 12) || ex <= now ? [exp, L.errExp] : c.length !== (amex ? 4 : 3) ? [cvc, L.errCvc.replace("{n}", amex ? 4 : 3)] : !nm.value.trim() ? [nm, L.errName] : null;
          if (bad) { bad[0].setAttribute("aria-invalid", "true"); bad[0].focus(); $("#ccMsg").textContent = bad[1]; return; }
          $("#ccMsg").textContent = "";
          finish({ method: brandOf(d) + " •••• " + d.slice(-4), brand: brandOf(d), last4: d.slice(-4) }, B);
        });
      } else if (m === "apple" || m === "google") {
        B.innerHTML = `<div class="wallet"><button type="button" class="wallet-btn ${m}" id="payBtn">${ICON[m]} ${esc(L.pay)} · ${esc(L[m])}</button><p class="tiny muted center" style="margin:0">${money(amount)} · ${esc(L.walletHint)}</p></div>`;
        B.querySelector("#payBtn").addEventListener("click", () => sheet(m, B));
      } else if (m === "paypal") {
        B.innerHTML = `<div class="wallet"><button type="button" class="wallet-btn paypal" id="payBtn">${ICON.paypal} ${esc(L.paypal)}</button><p class="tiny muted center" style="margin:0">${money(amount)}</p></div>`;
        B.querySelector("#payBtn").addEventListener("click", () => finish({ method: "PayPal" }, B));
      } else {
        B.innerHTML = `<div class="field"><label for="bk">${esc(L.bankPick)}</label><select id="bk"><option>Swedbank</option><option>SEB</option><option>Citadele</option><option>Luminor</option><option>Revolut</option></select></div><button type="button" class="wallet-btn bank" style="margin-top:14px" id="payBtn">${ICON.bank} ${esc(L.bankGo)} · ${money(amount)}</button>`;
        B.querySelector("#payBtn").addEventListener("click", () => finish({ method: "Bank link (" + B.querySelector("#bk").value + ")" }, B));
      }
    };
    const sheet = (kind, B) => {
      const s = document.createElement("div"); s.className = "paysheet"; s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", L[kind]);
      s.innerHTML = `<div class="sheet"><div class="row" style="justify-content:space-between"><b style="display:inline-flex;gap:8px;align-items:center;font-size:17px">${ICON[kind].replace("<svg", '<svg style="height:22px"')} ${esc(L[kind])} <span class="badge demo" style="margin-left:6px">demo</span></b><button type="button" class="icon-btn" data-x aria-label="Cancel" style="background:transparent;color:#fff">✕</button></div>
        <div class="row2" style="margin-top:12px"><span style="color:#999">Card</span><span>Demo Visa •••• 4242</span></div>
        <div class="row2"><span style="color:#999">Pay</span><span>AARON Event Agency</span></div>
        <div class="row2" style="font-weight:700;font-size:18px;border:0"><span>Total</span><span>${money(amount)}</span></div>
        <div class="bio" id="bio"><button type="button" class="btn btn-lg" style="background:#fff;color:#000;width:100%" id="okBtn">${esc(L.walletConfirm)}</button></div></div>`;
      document.body.appendChild(s); const ok = s.querySelector("#okBtn"); ok.focus();
      const close = () => { s.remove(); };
      s.addEventListener("click", e => { if (e.target === s || e.target.closest("[data-x]")) close(); });
      s.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
      ok.addEventListener("click", async () => {
        const bio = s.querySelector("#bio"); bio.innerHTML = `<div class="ring2"></div><span>${esc(L.processing)}…</span>`; await wait(1200);
        bio.innerHTML = `<div class="tick"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg></div><span>${esc(L.paid)}</span>`; await wait(700);
        close(); finish({ method: L[kind] + " (Demo Visa •••• 4242)" }, B, true);
      });
    };
    const finish = async (info, B, quick) => {
      busy = true; el.querySelectorAll(".paytab").forEach(b => b.disabled = true);
      B.innerHTML = `<div class="pay-success" role="status"><div class="burst" id="burst"><span class="loader" style="width:34px;height:34px;border-width:3px;border-color:rgba(10,10,18,.25);border-top-color:#0A0A12"></span></div>
        <h3 style="margin-top:18px" id="payState">${esc(L.processing)}…</h3><div class="pay-steps">${[L.s1, L.s2, L.s3].map((x, i) => `<span data-s="${i}"><i></i>${esc(x)}</span>`).join("")}</div></div>`;
      const step = i => B.querySelectorAll("[data-s]").forEach(s => s.classList.toggle("on", +s.dataset.s <= i));
      step(0); await wait(quick ? 300 : 700); step(1); await wait(quick ? 300 : 800); step(2);
      B.querySelector("#burst").innerHTML = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#0A0A12" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
      B.querySelector("#payState").textContent = L.paid; PAY.confetti(); await wait(650);
      onPaid && onPaid({ ...info, paidAt: new Date().toISOString(), demo: true });
    };
    shell();
  };
})();
