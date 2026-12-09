/* AARON · Brand & look.
   Each organiser can style two things and nothing else touches them:
   - their public ticket shop (what guests see): theme, accent colour, fonts, corners, the hero
     (3D particles, light flow, poster art, their own photo or plain colour), motion and which
     details show (countdown, tickets left, line-up, intro, parallax, 3D tilt);
   - their own dashboard: theme, accent, density, motion and which home cards show.
   Settings live in ws.brand and sync with the rest of the workspace. A visitor who turned motion
   off (or asked their device for reduced motion) always wins over the organiser's choice. */
(function () {
  "use strict";
  const B = window.BRAND = {};
  const d = document.documentElement;
  B.DEF = {
    shop: { theme: "midnight", accent: "#DFFF3A", font: "display", radius: "round", hero: "particles", motion: "cinematic", cover: "", tagline: "", loader: true, parallax: true, tilt: true, countdown: true, stock: true, lineup: true },
    dash: { theme: "dark", accent: "#DFFF3A", density: "comfortable", motion: "cinematic", hide: [] },
  };
  B.get = ws => {
    const b = (ws && ws.brand) || {};
    return { shop: Object.assign({}, B.DEF.shop, b.shop || {}), dash: Object.assign({}, B.DEF.dash, b.dash || {}, { hide: ((b.dash && b.dash.hide) || []).slice() }) };
  };
  const hex = v => (/^#[0-9a-f]{6}$/i.test(v || "") ? v : "#DFFF3A");
  const visitorOff = () => { try { return JSON.parse(localStorage.getItem("aaron-experience") || "{}").motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const ink = c => (window.MOTION ? MOTION.inkFor(c) : "#0A0A12");
  const BG = { dark: "#07070C", light: "#F6F5FA", contrast: "#000000" };
  B.themeOf = (x, shop) => (shop ? { midnight: "dark", daylight: "light", contrast: "contrast" }[x.theme] || "dark" : (BG[x.theme] ? x.theme : "dark"));
  B.bgOf = (x, shop) => BG[B.themeOf(x, shop)];

  /* put a look on the page */
  B.apply = (x, { shop = false } = {}) => {
    const th = B.themeOf(x, shop), a = hex(x.accent);
    if (th === "dark") delete d.dataset.theme; else d.dataset.theme = th;
    d.style.setProperty("--accent", a); d.style.setProperty("--accent-ink", ink(a)); d.dataset.accent = "custom";
    if (shop && x.font && x.font !== "display") d.dataset.font = x.font; else delete d.dataset.font;
    if (shop && x.radius && x.radius !== "round") d.dataset.radius = x.radius; else delete d.dataset.radius;
    if (!shop && x.density === "compact") d.dataset.density = "compact"; else delete d.dataset.density;
    if (!shop && x.hide && x.hide.length) d.dataset.hide = x.hide.join(" "); else delete d.dataset.hide;
    d.dataset.motion = visitorOff() ? "off" : (x.motion || "cinematic");
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = BG[th];
  };
  /* back to the visitor's own settings (login page, admin portal) */
  B.reset = () => {
    ["theme", "font", "radius", "density", "hide"].forEach(k => delete d.dataset[k]);
    d.style.removeProperty("--accent"); d.style.removeProperty("--accent-ink");
    let p = {}; try { p = JSON.parse(localStorage.getItem("aaron-experience") || "{}") || {}; } catch (e) {}
    d.dataset.accent = /^(signal|aurora|ember|ice|rose)$/.test(p.accent || "") ? p.accent : "signal";
    d.dataset.motion = visitorOff() ? "off" : (p.motion === "calm" ? "calm" : "cinematic");
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = "#07070C";
  };
  /* a photo the organiser uploads, shrunk so it fits comfortably in browser storage */
  B.shrink = file => new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) { rej(new Error("Please choose an image file.")); return; }
    const r = new FileReader(); r.onerror = () => rej(new Error("Couldn't read that file."));
    r.onload = () => { const img = new Image(); img.onerror = () => rej(new Error("That image couldn't be opened."));
      img.onload = () => { const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); let q = .84, out = c.toDataURL("image/jpeg", q); while (out.length > 700000 && q > .4) { q -= .12; out = c.toDataURL("image/jpeg", q); } res(out); };
      img.src = r.result; };
    r.readAsDataURL(file);
  });
  B.safeCover = v => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || "") ? v : "");

  /* a short intro for the shop, once per event per browser tab */
  B.shopIntro = (key, name) => {
    if (!window.MOTION || d.dataset.motion === "off") return Promise.resolve();
    try { if (sessionStorage.getItem("aaron-intro-" + key)) return Promise.resolve(); sessionStorage.setItem("aaron-intro-" + key, "1"); } catch (e) {}
    const el = document.createElement("div"); el.className = "intro"; el.setAttribute("aria-hidden", "true");
    const words = String(name || "Tickets").split(/\s+/).slice(0, 4);
    el.innerHTML = `<div class="intro-panel"></div><div class="intro-panel"></div><div class="intro-core"><div class="intro-word" style="font-size:clamp(40px,9vw,120px);flex-wrap:wrap;justify-content:center;gap:0 .25em;text-align:center;max-width:90vw">${words.map(w => `<span>${w.replace(/[&<>"']/g, "")}</span>`).join("")}</div><div class="intro-meta"><span>Tickets</span><span class="intro-num">000</span></div><div class="intro-bar"><i></i></div></div>`;
    document.body.prepend(el); d.classList.add("ld");
    try { sessionStorage.setItem("aaron-intro", sessionStorage.getItem("aaron-intro") || ""); } catch (e) {}
    return MOTION.loader();
  };

  /* ---------- the settings page in the customer dashboard ---------- */
  const SWATCHES = ["#DFFF3A", "#FF8A3D", "#5FE3FF", "#FF5CC8", "#A99DFF", "#43E0A0", "#FFFFFF", "#2F6BFF"];
  const HOME_CARDS = [["kpis", "Numbers at the top", "Days to go, tickets, revenue, profit"], ["auto", "Automation card", "Mode and the run buttons"], ["venue", "Venue booking", "Status of your venue request"], ["shop", "Ticket shop card", "QR code and link"], ["update", "Email me an update", "Instant report button"], ["activity", "Activity and messages", "What the agents did and sent"]];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const page = arg => {
    const P = window.P, A = window.A, ws = P.ws;
    let draft = B.get(ws), saved = JSON.stringify(draft), tab = arg === "dashboard" ? "dash" : "shop";
    const shopUrl = `tickets.html?e=${encodeURIComponent(ws.id)}`;
    P.shell("brand", "Brand &amp; look", "Make the ticket shop look like your event, and set up this dashboard the way you like to work. Your guests see the shop; only you see the dashboard.", `
      <div class="tabs" role="tablist" aria-label="What to customise"><button role="tab" type="button" data-tab="shop" aria-selected="${tab === "shop"}">Ticket shop</button><button role="tab" type="button" data-tab="dash" aria-selected="${tab === "dash"}">Your dashboard</button></div>
      <div class="brand-grid"><div class="stack" id="bctl"></div><div class="brand-prev" id="bprev"></div></div>
      <div class="save-bar" id="sbar"><span class="dot" aria-hidden="true"></span><span id="bstate" role="status">All changes saved</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" type="button" id="bReset">Reset to default</button><button class="btn btn-primary btn-sm" type="button" id="bSave">Save changes</button></div>`);
    const ctl = document.getElementById("bctl"), prev = document.getElementById("bprev");
    let frame = null;
    const push = () => { if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "aaron-brand", shop: draft.shop }, location.origin); };
    const dirty = () => { const isD = JSON.stringify(draft) !== saved; document.getElementById("sbar").classList.toggle("dirty", isD); document.getElementById("bstate").textContent = isD ? "Unsaved changes" : "All changes saved"; };

    const opts = (k, title, list, hint) => `<div class="card"><h4>${title}</h4>${hint ? `<p class="small muted" style="margin:4px 0 0">${hint}</p>` : ""}<div class="opt-row" role="radiogroup" aria-label="${esc(title.replace(/<[^>]+>/g, ""))}" style="margin-top:12px">${list.map(([v, label, sub, vis]) => `<button type="button" class="opt" role="radio" data-k="${k}" data-v="${v}" aria-checked="${draft[tab][k] === v}">${vis || ""}<b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</button>`).join("")}</div></div>`;
    const accent = () => {
      const x = draft[tab], a = hex(x.accent), bg = B.bgOf(x, tab === "shop"), cr = window.MOTION ? MOTION.contrast(a, bg) : 4.5, txt = window.MOTION ? MOTION.contrast(a, ink(a)) : 10;
      return `<div class="card"><h4>Accent colour</h4><p class="small muted" style="margin:4px 0 0">Used for buttons, highlights and the 3D light. Button text switches between black and white by itself so it stays readable.</p>
        <div class="acc-row" role="radiogroup" aria-label="Accent colour" style="margin-top:12px">${SWATCHES.map(c => `<button type="button" class="acc" role="radio" data-k="accent" data-v="${c}" style="--c:${c}" aria-label="${c}" aria-checked="${a.toLowerCase() === c.toLowerCase()}"></button>`).join("")}
          <label class="acc-pick" title="Pick any colour"><span class="sr-only">Pick any colour</span><input type="color" id="accPick" value="${a}"></label><span class="mono small">${a.toUpperCase()}</span></div>
        <div class="row" style="margin-top:12px;gap:8px"><span class="cr">Button text ${txt.toFixed(1)}:1 ${txt >= 4.5 ? "✓" : "⚠"}</span><span class="cr">On the background ${cr.toFixed(1)}:1 ${cr >= 3 ? "✓" : "⚠"}</span></div>
        ${cr < 3 ? `<p class="small" style="margin:10px 0 0;color:var(--warn)">This colour is hard to see on the ${tab === "shop" ? draft.shop.theme : draft.dash.theme} background. Buttons stay readable, but thin lines and progress bars will be faint. A darker or stronger colour works better here.</p>` : ""}</div>`;
    };
    const toggles = (title, list) => `<div class="card"><h4>${title}</h4><div class="stack" style="margin-top:12px;gap:12px">${list.map(([k, label, sub]) => `<label class="switch"><input type="checkbox" data-t="${k}" ${draft[tab][k] ? "checked" : ""}><span class="track"></span><span>${label}${sub ? `<span class="small muted" style="display:block">${sub}</span>` : ""}</span></label>`).join("")}</div></div>`;
    const motionOpts = () => opts("motion", "Motion", [["cinematic", "Cinematic", "Full 3D, parallax and reveals"], ["calm", "Calm", "Slower and softer"], ["off", "Off", "Still, nothing moves"]], "Anyone who has asked their phone or computer for less motion always gets the still version.");

    const drawShop = () => `
      ${opts("theme", "Theme", [["midnight", "Midnight", "Dark, glowing", '<span class="sw" style="background:linear-gradient(135deg,#07070C,#1A1A2A)"></span>'], ["daylight", "Daylight", "Light and clean", '<span class="sw" style="background:linear-gradient(135deg,#FFFFFF,#E6E4F2)"></span>'], ["contrast", "High contrast", "Black, brightest text", '<span class="sw" style="background:#000;border-color:#fff"></span>']])}
      ${accent()}
      ${opts("hero", "Top of the shop", [["particles", "3D particles", "A light cloud that turns into shapes"], ["light", "Light flow", "Moving stage haze"], ["poster", "Poster art", "Generated for your event"], ["image", "Your photo", "Upload a poster or venue shot"], ["plain", "Plain colour", "Simple and fast"]])}
      ${draft.shop.hero === "image" ? `<div class="card"><h4>Your photo</h4><p class="small muted" style="margin:4px 0 0">JPG or PNG. Wide pictures work best. It's resized to about 1600 pixels so the page stays fast.</p><div class="row" style="margin-top:12px;align-items:center">${B.safeCover(draft.shop.cover) ? `<span style="width:96px;height:60px;border-radius:10px;background:url('${B.safeCover(draft.shop.cover)}') center/cover;border:1px solid var(--line2)"></span>` : ""}<label class="btn btn-secondary btn-sm" style="cursor:pointer">${draft.shop.cover ? "Change photo" : "Upload photo"}<input type="file" accept="image/*" id="cover" class="sr-only"></label>${draft.shop.cover ? '<button type="button" class="btn btn-ghost btn-sm" id="coverX">Remove</button>' : ""}<span class="msg" id="coverMsg" role="status"></span></div></div>` : ""}
      <div class="card"><h4>Tagline</h4><p class="small muted" style="margin:4px 0 0">One line under the event name. Leave empty to use the one from your event details.</p><input id="tagline" maxlength="140" style="margin-top:10px;width:100%" value="${esc(draft.shop.tagline)}" placeholder="${esc(ws.event.event.tagline || "Three rooms. One night. Riga.")}"></div>
      ${opts("font", "Headline font", [["display", "Bold display", "Wide and loud", '<span class="aa" style="font-family:Syne,sans-serif;font-weight:800">Aa</span>'], ["clean", "Clean", "Simple and modern", '<span class="aa" style="font-family:Inter,sans-serif;font-weight:700">Aa</span>'], ["serif", "Classic serif", "Elegant, for galas", '<span class="aa" style="font-family:Georgia,serif;font-weight:700">Aa</span>'], ["mono", "Mono", "Techno, underground", '<span class="aa" style="font-family:ui-monospace,monospace;font-weight:700">Aa</span>']])}
      ${opts("radius", "Corners", [["round", "Round", "Pill buttons"], ["soft", "Soft", "Gently rounded"], ["sharp", "Sharp", "Square and graphic"]])}
      ${motionOpts()}
      ${toggles("What guests see", [["loader", "Intro screen", "Your event name counts in once per visit"], ["parallax", "Parallax", "The top moves at its own pace as guests scroll"], ["tilt", "3D tilt", "The top tilts toward the mouse on computers"], ["countdown", "Countdown", "Days, hours and minutes to doors"], ["stock", "Tickets left", "\"Only 12 left\" when a tier is nearly gone"], ["lineup", "Line-up", "Artist names under the title"]])}
      <div class="row"><a class="btn btn-secondary btn-sm" href="${shopUrl}" target="_blank" rel="noopener">Open my shop ↗</a><button type="button" class="btn btn-ghost btn-sm" id="copyLink">Copy shop link</button></div>`;
    const drawDash = () => `
      ${opts("theme", "Theme", [["dark", "Dark", "Easy on the eyes at night", '<span class="sw" style="background:linear-gradient(135deg,#07070C,#1A1A2A)"></span>'], ["light", "Light", "For daytime and printing", '<span class="sw" style="background:linear-gradient(135deg,#FFFFFF,#E6E4F2)"></span>'], ["contrast", "High contrast", "Brightest text, strongest lines", '<span class="sw" style="background:#000;border-color:#fff"></span>']])}
      ${accent()}
      ${opts("density", "Density", [["comfortable", "Comfortable", "More space"], ["compact", "Compact", "More on screen"]])}
      ${motionOpts()}
      <div class="card"><h4>Home page cards</h4><p class="small muted" style="margin:4px 0 0">"Needs your attention" always stays, so you never miss an urgent alert.</p><div class="stack" style="margin-top:12px;gap:12px">${HOME_CARDS.map(([k, l, s]) => `<label class="switch"><input type="checkbox" data-h="${k}" ${draft.dash.hide.includes(k) ? "" : "checked"}><span class="track"></span><span>${l}<span class="small muted" style="display:block">${s}</span></span></label>`).join("")}</div></div>`;

    const drawPrev = () => {
      if (tab === "shop") {
        if (!frame || !prev.contains(frame)) {
          prev.innerHTML = `<div class="frame"><div class="bar"><i></i><i></i><i></i><span style="margin-left:6px">Live preview · what guests see</span></div><iframe title="Ticket shop preview" src="${shopUrl}&preview=1" loading="lazy" style="height:calc(100% - 37px)"></iframe></div><p class="tiny muted" style="margin:10px 2px 0">Changes show here straight away. Guests see them after you save.</p>`;
          frame = prev.querySelector("iframe"); frame.addEventListener("load", push);
        } else push();
      } else { frame = null; prev.innerHTML = `<div class="card"><h4>You're looking at it</h4><p class="small muted" style="margin:6px 0 0">Dashboard changes apply to this page as you click, so you can see them right away. Press <b>Save changes</b> to keep them, or leave the page to undo.</p><div class="row" style="margin-top:14px;gap:8px"><a class="btn btn-secondary btn-sm" href="#/c">Go to home</a></div></div>`; }
    };
    const draw = (focusSel) => {
      ctl.innerHTML = tab === "shop" ? drawShop() : drawDash();
      if (tab === "dash") B.apply(draft.dash); else B.apply(B.get(ws).dash);
      drawPrev(); dirty();
      if (focusSel) ctl.querySelector(focusSel)?.focus();
      document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
    };
    const set = (k, v, sel) => { draft[tab][k] = v; draw(sel); if (tab === "shop") push(); };
    ctl.addEventListener("click", e => {
      const o = e.target.closest("[data-k][data-v]"); if (o) { set(o.dataset.k, o.dataset.v, `[data-k="${o.dataset.k}"][data-v="${o.dataset.v}"]`); return; }
      if (e.target.id === "coverX") { set("cover", "", null); return; }
      if (e.target.id === "copyLink") A.copy(A.shopUrl(ws.id), "Shop link copied");
    });
    ctl.addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.t) { set(t.dataset.t, t.checked, `[data-t="${t.dataset.t}"]`); return; }
      if (t.dataset.h) { const h = new Set(draft.dash.hide); if (t.checked) h.delete(t.dataset.h); else h.add(t.dataset.h); set("hide", [...h], `[data-h="${t.dataset.h}"]`); return; }
      if (t.id === "accPick") { set("accent", t.value, "#accPick"); return; }
      if (t.id === "cover" && t.files[0]) { const m = document.getElementById("coverMsg"); m.textContent = "Resizing…"; try { set("cover", await B.shrink(t.files[0]), null); } catch (err) { m.textContent = err.message; } }
    });
    let tq = 0;
    ctl.addEventListener("input", e => {
      if (e.target.id === "tagline") { draft.shop.tagline = e.target.value; dirty(); clearTimeout(tq); tq = setTimeout(push, 250); }
      if (e.target.id === "accPick") { draft[tab].accent = e.target.value; if (tab === "dash") B.apply(draft.dash); clearTimeout(tq); tq = setTimeout(push, 120); dirty(); }
    });
    document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { tab = b.dataset.tab; draw(); }));
    document.getElementById("bSave").addEventListener("click", () => {
      ws.brand = JSON.parse(JSON.stringify(draft)); saved = JSON.stringify(draft);
      A.log(ws, "Event Producer", "Brand & look updated: " + (tab === "shop" ? "ticket shop" : "dashboard") + "."); A.saveWs(ws); B.apply(draft.dash);
      dirty(); A.toast("Saved", tab === "shop" ? "Guests now see the new look." : "Your dashboard keeps this look.");
    });
    document.getElementById("bReset").addEventListener("click", () => { draft[tab] = JSON.parse(JSON.stringify(B.DEF[tab])); draw(); if (tab === "shop") push(); A.toast("Back to the default look", "Press Save to keep it."); });
    draw();
  };
  document.addEventListener("DOMContentLoaded", () => { if (window.MOTION && MOTION.initApp) MOTION.initApp(); });
  const reg = () => { if (window.MODULES) window.MODULES.brand = page; };
  if (window.MODULES) reg(); else document.addEventListener("DOMContentLoaded", reg);
})();
