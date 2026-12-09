/* AARON · motion layer v2 ("Stage")
   Works on top of fx.js. Everything here respects the visitor's motion setting
   (html[data-motion] = cinematic | calm | off, set by prefs.js) and prefers-reduced-motion.

   MOTION.loader()        intro screen with a real load counter, then a curtain reveal
   MOTION.particles(c,o)  a 3D WebGL particle cloud that morphs between shapes (sphere, the A,
                          a sound wave, a ring) as you scroll, and turns toward the pointer
   MOTION.fly(section)    the 8 agents as glass cards in 3D space; scrolling flies the camera through
   MOTION.init()          parallax, clip reveals, staggers, spotlight borders, ripples, cursor labels,
                          scroll progress, nav pill, smooth FAQ, velocity marquee, experience panel */
(function () {
  "use strict";
  const M = window.MOTION = {};
  const d = document.documentElement;
  const off = () => d.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const calm = () => d.dataset.motion === "calm";
  const fine = matchMedia("(pointer:fine)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- colour helpers ---------- */
  M.ACCENTS = { signal: ["#DFFF3A", "Signal"], aurora: ["#8B7DFF", "Aurora"], ember: ["#FF8A3D", "Ember"], ice: ["#5FE3FF", "Ice"], rose: ["#FF5CC8", "Rose"] };
  const hexRgb = h => { h = String(h || "").replace("#", ""); if (h.length === 3) h = h.split("").map(c => c + c).join(""); const n = parseInt(h, 16); return isNaN(n) ? [223, 255, 58] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const lum = rgb => { const c = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  M.contrast = (a, b) => { const x = lum(hexRgb(a)), y = lum(hexRgb(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  M.inkFor = hex => (M.contrast(hex, "#0A0A12") >= M.contrast(hex, "#FFFFFF") ? "#0A0A12" : "#FFFFFF");
  M.accent = () => (getComputedStyle(d).getPropertyValue("--accent").trim() || "#DFFF3A");
  M.rgb = hexRgb;

  /* ---------- visitor experience settings ---------- */
  const KEY = "aaron-experience";
  M.exp = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  M.setExp = patch => {
    const p = Object.assign(M.exp(), patch); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
    if (patch.accent) d.dataset.accent = patch.accent;
    if ("contrast" in patch) { if (patch.contrast === "high") d.dataset.contrast = "high"; else delete d.dataset.contrast; }
    if (patch.motion) { d.dataset.motion = patch.motion; }
    document.dispatchEvent(new CustomEvent("aaron:exp", { detail: p }));
    return p;
  };

  /* ---------- 1. Loader ---------- */
  M.loader = () => new Promise(res => {
    const el = document.querySelector(".intro");
    if (!d.classList.contains("ld") || !el) { d.classList.remove("ld"); if (el) el.remove(); res(); return; }
    const num = el.querySelector(".intro-num"), bar = el.querySelector(".intro-bar i");
    let target = 55, shown = 0; const t0 = performance.now();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { target = Math.max(target, 82); });
    const done = () => { target = 100; };
    if (document.readyState === "complete") done(); else addEventListener("load", done, { once: true });
    setTimeout(done, 2400);   // a slow image never holds the intro back
    const tick = now => {
      const floor = clamp((now - t0) / (calm() ? 700 : 1250), 0, 1) * 100;   // a short, fixed show even on fast connections
      const goal = Math.min(target, floor);
      shown += (goal - shown) * .14; if (goal - shown < .6) shown = goal;
      num.textContent = String(Math.round(shown)).padStart(3, "0");
      bar.style.transform = `scaleX(${shown / 100})`;
      if (shown >= 100) {
        el.classList.add("out"); try { sessionStorage.setItem("aaron-intro", "1"); } catch (e) {}
        setTimeout(() => { d.classList.remove("ld"); res(); }, 520);
        setTimeout(() => el.remove(), 1600); return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  /* ---------- 2. 3D particles ---------- */
  const PV = `
attribute vec3 a0,a1,a2,a3;attribute float aR;
uniform float uT,uA,uB,uF,uAsp,uSize,uWave;uniform vec2 uPtr;uniform float uSpin;
varying float vR;varying float vZ;
vec3 S(float i){if(i<.5)return a0;if(i<1.5)return a1;if(i<2.5)return a2;return a3;}
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
void main(){
  float f=smoothstep(aR*.45,aR*.45+.55,uF);
  vec3 p=mix(S(uA),S(uB),f);
  float swirl=sin(f*3.14159);
  p+=vec3(sin(aR*41.+uT*.7),cos(aR*23.+uT*.6),sin(aR*67.+uT*.5))*.45*swirl;
  float ww=(uA>1.5&&uA<2.5?1.-f:0.)+(uB>1.5&&uB<2.5?f:0.);
  p.y+=(sin(p.x*1.7+uT*1.3)*.26+sin(p.z*2.3+uT*.9)*.16)*ww*uWave;
  p*=1.+sin(uT*.9+aR*6.283)*.012;
  vec3 q=rY(uSpin+uPtr.x*.45)*rX(-.16-ww*.32+uPtr.y*.28)*p;
  q.z-=5.4;
  vZ=-q.z;vR=aR;
  gl_Position=vec4(q.x*1.95/uAsp,q.y*1.95,0.,vZ);
  gl_PointSize=uSize*(.55+aR*.95)*5.4/vZ;
}`;
  const PF = `precision mediump float;
uniform vec3 uC1,uC2,uC3;uniform float uFade;
varying float vR;varying float vZ;
void main(){
  vec2 c=gl_PointCoord-.5;float r=length(c);
  float a=smoothstep(.5,.0,r);a*=a;
  vec3 col=vR<.45?mix(uC2,uC3,vR/.45):vR<.86?mix(uC3,uC2,(vR-.45)/.41):uC1;
  float depth=clamp(1.35-(vZ-4.)*.3,.25,1.2);
  a*=(.35+.65*vR)*uFade*depth;
  gl_FragColor=vec4(col*a,a);
}`;
  // seeded random so every visit gets the same shapes
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const logoPoints = () => {
    const S = 220, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = `800 ${S * .95}px Syne, Inter, Arial, sans-serif`; x.fillText("A", S / 2, S * .54);
    const px = x.getImageData(0, 0, S, S).data, out = [];
    for (let y = 0; y < S; y += 2) for (let X = 0; X < S; X += 2) if (px[(y * S + X) * 4 + 3] > 128) out.push([X / S - .5, .5 - y / S]);
    return out.length ? out : [[0, 0]];
  };
  const shapes = N => {
    seed = 7;
    const A = [new Float32Array(N * 3), new Float32Array(N * 3), new Float32Array(N * 3), new Float32Array(N * 3)], R = new Float32Array(N);
    const L = logoPoints(), cols = Math.ceil(Math.sqrt(N * 2.4)), rows = Math.ceil(N / cols);
    for (let i = 0; i < N; i++) {
      const k = i * 3; R[i] = rnd();
      // 0 · sphere, like a mirror ball
      const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), th = i * 2.399963, rad = 1.55 * (.94 + rnd() * .1);
      A[0][k] = Math.cos(th) * r * rad; A[0][k + 1] = y * rad; A[0][k + 2] = Math.sin(th) * r * rad;
      // 1 · the A mark
      const p = L[Math.floor(rnd() * L.length)];
      A[1][k] = p[0] * 3.5 + (rnd() - .5) * .03; A[1][k + 1] = p[1] * 3.5 + (rnd() - .5) * .03; A[1][k + 2] = (rnd() - .5) * .4;
      // 2 · a sound wave over the crowd
      const cx = i % cols, cz = Math.floor(i / cols);
      A[2][k] = (cx / (cols - 1) - .5) * 6.6; A[2][k + 1] = -.55; A[2][k + 2] = (cz / Math.max(1, rows - 1) - .5) * 3.6;
      // 3 · a ring of light with a soft halo
      const u = rnd() * Math.PI * 2, v = rnd() * Math.PI * 2, tube = .06 + Math.pow(rnd(), 3) * .5;
      A[3][k] = (1.5 + tube * Math.cos(v)) * Math.cos(u); A[3][k + 1] = (1.5 + tube * Math.cos(v)) * Math.sin(u) * .92; A[3][k + 2] = tube * Math.sin(v);
    }
    return { A, R };
  };
  /* options: { anchors: [elements with data-shape], auto: seconds per shape (shop hero), fade } */
  M.particles = (canvas, o = {}) => {
    if (!canvas || off()) return null;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, PV)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PF)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const small = innerWidth < 760, N = o.count || (small ? 3800 : calm() ? 6000 : 9500);
    const { A, R } = shapes(N);
    ["a0", "a1", "a2", "a3"].forEach((n, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, A[i], gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); });
    { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, R, gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, "aR"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 1, gl.FLOAT, false, 0, 0); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const U = {}; ["uT", "uA", "uB", "uF", "uAsp", "uSize", "uWave", "uPtr", "uSpin", "uC1", "uC2", "uC3", "uFade"].forEach(n => U[n] = gl.getUniformLocation(pr, n));
    const setColors = () => {
      const c1 = hexRgb(o.accent || M.accent()).map(v => v / 255);
      gl.uniform3f(U.uC1, c1[0], c1[1], c1[2]); gl.uniform3f(U.uC2, .55, .49, 1); gl.uniform3f(U.uC3, .25, .9, .88);
    };
    setColors(); document.addEventListener("aaron:exp", setColors);
    const maxDpr = Math.min(devicePixelRatio || 1, 2); let dpr = maxDpr, W = 1, H = 1;
    const size = () => { const b = canvas.getBoundingClientRect(); W = Math.max(1, Math.round(b.width * dpr)); H = Math.max(1, Math.round(b.height * dpr)); canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); };
    size(); addEventListener("resize", size, { passive: true });
    let px = 0, py = 0, tx = 0, ty = 0;
    if (fine) addEventListener("pointermove", e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
    // where we are on the page decides the shape: each anchor names one, and we blend between neighbours
    const anchors = (o.anchors || []).map(el => ({ el, s: +el.dataset.shape || 0, fade: el.dataset.fade ? +el.dataset.fade : 1 }));
    let cur = { a: 0, b: 0, f: 0, fade: o.fade ?? 1 };
    const target = now => {
      if (o.auto) { const T = now / 1000 / o.auto, i = Math.floor(T), seq = o.seq || [0, 3, 1, 2]; return { a: seq[i % seq.length], b: seq[(i + 1) % seq.length], f: smooth(.55, 1, T - i), fade: o.fade ?? 1 }; }
      if (!anchors.length) return cur;
      const c = innerHeight / 2; let prev = anchors[0], next = anchors[0], pc = -1e9, nc = 1e9;
      for (const a of anchors) { const r = a.el.getBoundingClientRect(), mid = r.top + Math.min(r.height, innerHeight) / 2; if (mid <= c && mid > pc) { pc = mid; prev = a; } if (mid > c && mid < nc) { nc = mid; next = a; } }
      if (pc === -1e9) return { a: next.s, b: next.s, f: 0, fade: next.fade };
      if (nc === 1e9) return { a: prev.s, b: prev.s, f: 0, fade: prev.fade };
      const t = smooth(.25, .75, (c - pc) / (nc - pc));
      return { a: prev.s, b: next.s, f: t, fade: prev.fade + (next.fade - prev.fade) * t };
    };
    let fade = 0, last = 0, spin = 0, raf = 0, slow = 0, alive = true;
    const t0 = performance.now();
    const frame = now => {
      raf = 0; if (!alive) return;
      if (document.hidden) { last = 0; return; }
      const dt = last ? Math.min(80, now - last) : 16.7; last = now;
      if (dt > 24) { if (++slow > 30 && dpr > 1) { dpr = Math.max(1, dpr * .75); size(); slow = 0; } } else slow = Math.max(0, slow - 1);
      const k = 1 - Math.pow(.9, dt / 16.7);
      px += (tx - px) * k * .6; py += (ty - py) * k * .6;
      const tg = target(now);
      if (tg.a !== cur.a || tg.b !== cur.b) cur = { a: tg.a, b: tg.b, f: tg.f, fade: cur.fade };
      cur.f += (tg.f - cur.f) * k; cur.fade += (tg.fade - cur.fade) * k;
      fade = Math.min(1, fade + dt / 900);   // fades in on load
      spin += dt / 1000 * (calm() ? .05 : .11);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U.uT, (now - t0) / 1000); gl.uniform1f(U.uA, cur.a); gl.uniform1f(U.uB, cur.b); gl.uniform1f(U.uF, cur.f);
      gl.uniform1f(U.uAsp, W / H); gl.uniform1f(U.uSize, (o.size || (small ? 2.6 : 2.2)) * dpr); gl.uniform1f(U.uWave, 1);
      gl.uniform2f(U.uPtr, px, py); gl.uniform1f(U.uSpin, spin); gl.uniform1f(U.uFade, fade * cur.fade * (o.gain || 1));
      gl.drawArrays(gl.POINTS, 0, N);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !raf && alive) raf = requestAnimationFrame(frame); });
    return { setColors, setAccent: c => { o.accent = c; setColors(); }, destroy: () => { alive = false; const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } };
  };

  /* ---------- 3. Fly through the team (CSS 3D) ---------- */
  M.TEAM = [
    ["01", "Box Office Analyst", "Sells your tickets and tells you when you'll sell out.", ["One QR code per guest", "Promo codes and tier limits", "Door check-in by camera"]],
    ["02", "Artist Liaison", "Sends contracts, chases signatures, keeps riders in order.", ["Reminder every 5 days", "Urgent alert after 2 tries", "Automatic or draft-only"]],
    ["03", "Promo Writer", "Writes posts, stories, SMS and posters in your voice.", ["English, Latvian, Russian", "Posters with your QR", "You post, it never does"]],
    ["04", "Sponsorship Lead", "Finds brands that fit your crowd and writes the pitch.", ["Fit score for each brand", "You approve first contact", "Follow-ups tracked"]],
    ["05", "Venue Planner", "Books the room and plans the night minute by minute.", ["39 Riga venues", "Booking request written for you", "Running order within curfew"]],
    ["06", "Crowd Safety", "Enough guards, short queues, never over capacity.", ["Guard and lane plan", "Live capacity counter", "Incident log on the night"]],
    ["07", "Budget Controller", "Every cost and every euro, with your break-even date.", ["Profit and loss live", "21% VAT shown", "Synced to Google Sheets"]],
    ["08", "Event Producer", "Checks the other seven and emails you what matters.", ["Approvals in one place", "Daily email report", "Final report on the night"]]];
  M.fly = sec => {
    if (!sec) return;
    const world = sec.querySelector(".fly-world"), count = sec.querySelector(".fly-count b"), bar = sec.querySelector(".fly-progress i"), head = sec.querySelector(".fly-head");
    world.innerHTML = M.TEAM.map(([n, name, line, list], i) => `<article class="fly-card" style="--i:${i}"><canvas aria-hidden="true"></canvas><div class="fly-glass"><span class="fly-n">${n}</span><h3>${name}</h3><p>${line}</p><ul>${list.map(x => `<li>${x}</li>`).join("")}</ul></div></article>`).join("");
    const cards = $$(".fly-card", world);
    cards.forEach((c, i) => { if (window.FX && FX.art) requestAnimationFrame(() => FX.art(c.querySelector("canvas"), "agent" + i + c.textContent.slice(0, 12))); });
    if (off()) { sec.classList.add("fly-static"); return; }
    const gap = innerWidth < 760 ? 760 : 1050;
    const place = () => cards.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, wide = innerWidth >= 760;
      c._z = -(i + 1) * gap; c._x = wide ? side * Math.min(330, innerWidth * .22) : side * 26; c._y = ((i % 3) - 1) * (wide ? 50 : 30); c._r = wide ? -side * 16 : -side * 6;
    });
    place(); addEventListener("resize", place, { passive: true });
    let p = 0, tp = 0, raf = 0, last = 0, rx = 0, ry = 0, trx = 0, try_ = 0;
    if (fine) sec.addEventListener("pointermove", e => { trx = (e.clientY / innerHeight - .5) * -5; try_ = (e.clientX / innerWidth - .5) * 7; }, { passive: true });
    const read = () => { const r = sec.getBoundingClientRect(); tp = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1); };
    const loop = now => {
      raf = 0; const dt = last ? Math.min(64, now - last) : 16.7; last = now; const k = 1 - Math.pow(.86, dt / 16.7);
      p += (tp - p) * k; rx += (trx - rx) * k * .5; ry += (try_ - ry) * k * .5;
      const cam = p * (cards.length + .6) * gap;
      world.style.transform = `translate3d(0,0,${cam}px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      let active = 0; const enter = clamp(p * 14, 0, 1);   // cards fade in as the title flies away
      cards.forEach((c, i) => {
        const z = c._z + cam;   // distance from the camera: negative is ahead of you
        const o = z > 220 ? clamp(1 - (z - 220) / 260, 0, 1) : clamp(1 + (z + gap * 3.2) / (gap * 1.4), 0, 1);
        c.style.transform = `translate3d(${c._x}px,${c._y}px,${c._z}px) rotateY(${c._r * (z > -gap ? 1 - clamp((z + gap) / gap, 0, 1) * .6 : 1)}deg)`;
        c.style.opacity = (o * enter).toFixed(3); c.style.visibility = o * enter < .01 ? "hidden" : "visible";
        if (z > -gap * .9 && z < 260) active = i;
      });
      if (head) { head.style.opacity = clamp(1 - p * 9, 0, 1); head.style.transform = `translate3d(0,0,${p * 2400}px)`; }
      if (count) count.textContent = String(active + 1).padStart(2, "0");
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (Math.abs(tp - p) > .0005 || Math.abs(trx - rx) + Math.abs(try_ - ry) > .01) raf = requestAnimationFrame(loop); else last = 0;
    };
    const kick = () => { read(); if (!raf) raf = requestAnimationFrame(loop); };
    addEventListener("scroll", kick, { passive: true }); sec.addEventListener("pointermove", kick, { passive: true }); kick();
  };

  /* ---------- 4. page behaviours ---------- */
  const parallax = () => {
    const els = $$("[data-speed],[data-xspeed]"); if (!els.length || off()) return;
    let q = 0;
    const run = () => { q = 0; const vh = innerHeight; els.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return; const c = r.top + r.height / 2 - vh / 2, s = (calm() ? .5 : 1); el.style.translate = `${el.dataset.xspeed ? (c * +el.dataset.xspeed * s).toFixed(1) : 0}px ${el.dataset.speed ? (-c * +el.dataset.speed * s).toFixed(1) : 0}px`; }); };
    addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(run); }, { passive: true }); addEventListener("resize", run, { passive: true }); run();
  };
  const heroScroll = () => {
    const inner = document.querySelector(".hero-fx .hero-inner"), field = document.querySelector(".hero-fx canvas.fx"), hint = document.querySelector(".scroll-hint");
    if (!inner || off()) return; let q = 0;
    const run = () => { q = 0; const p = clamp(scrollY / innerHeight, 0, 1.2);
      inner.style.translate = `0 ${(p * 140).toFixed(1)}px`; inner.style.opacity = clamp(1 - p * 1.25, 0, 1).toFixed(3);
      if (field) { field.style.opacity = clamp(1 - p * .85, 0, 1).toFixed(3); field.dataset.paused = p > 1.15 ? "1" : ""; if (p <= 1.15 && field._resume) field._resume(); }
      if (hint) hint.style.opacity = clamp(1 - p * 4, 0, 1); };
    addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(run); }, { passive: true }); run();
  };
  const reveals = () => {
    const els = $$(".reveal-clip,.reveal-scale,.reveal-line,[data-stagger]");
    $$("[data-stagger]").forEach(p => [...p.children].forEach((c, i) => c.style.setProperty("--i", i)));
    if (off() || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    els.forEach(e => io.observe(e));
  };
  const spotlight = () => {
    $$(".plan,.mode,.card,.service,.vcard,.fly-card").forEach(c => c.classList.add("hov-spot"));
    document.addEventListener("pointermove", e => { const c = e.target.closest && e.target.closest(".hov-spot,.tilt,.btn"); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - b.left) + "px"); c.style.setProperty("--my", (e.clientY - b.top) + "px"); }, { passive: true });
  };
  const ripples = () => {
    document.addEventListener("pointerdown", e => {
      const b = e.target.closest && e.target.closest(".btn,.chip,.icon-btn,.seg button,.xp-sw"); if (!b || off()) return;
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, i = document.createElement("span");
      i.className = "ripple"; i.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      b.appendChild(i); setTimeout(() => i.remove(), 700);
    });
  };
  const cursorLabels = () => {
    if (!fine || off()) return;
    document.addEventListener("pointerover", e => {
      const dot = document.querySelector(".cursor-dot"); if (!dot) return;
      const t = e.target.closest && e.target.closest("[data-cursor]");
      if (t) { dot.dataset.label = t.dataset.cursor; dot.classList.add("label"); } else { dot.classList.remove("label"); }
    });
  };
  const progress = () => {
    const bar = document.createElement("div"); bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true"); document.body.appendChild(bar);
    const top = document.createElement("button"); top.className = "to-top"; top.type = "button"; top.setAttribute("aria-label", "Back to top");
    top.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" class="trk"/><circle cx="22" cy="22" r="20" class="val" pathLength="100"/><path d="M22 29V15m-6 6 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    top.addEventListener("click", () => scrollTo({ top: 0, behavior: off() ? "auto" : "smooth" })); document.body.appendChild(top);
    const val = top.querySelector(".val"); let q = 0;
    const run = () => { q = 0; const h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? clamp(scrollY / h, 0, 1) : 0; bar.style.transform = `scaleX(${p})`; val.style.strokeDashoffset = 100 - p * 100; top.classList.toggle("show", scrollY > innerHeight * .9); };
    addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(run); }, { passive: true }); run();
  };
  const navPill = () => {
    const links = document.querySelector(".nav .links"); if (!links) return;
    const pill = document.createElement("span"); pill.className = "nav-pill"; pill.setAttribute("aria-hidden", "true"); links.prepend(pill);
    const as = $$("a", links); let active = null;
    const to = a => { if (!a) { pill.style.opacity = 0; return; } pill.style.opacity = 1; pill.style.width = a.offsetWidth + "px"; pill.style.transform = `translateX(${a.offsetLeft}px)`; };
    as.forEach(a => a.addEventListener("pointerenter", () => to(a)));
    links.addEventListener("pointerleave", () => to(active));
    const secs = as.map(a => (a.getAttribute("href") || "").startsWith("#") ? document.querySelector(a.getAttribute("href")) : null);
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const i = secs.indexOf(e.target); active = as[i]; as.forEach(x => x.classList.toggle("on", x === active)); if (!links.matches(":hover")) to(active); } }), { rootMargin: "-45% 0px -50% 0px" });
      secs.forEach(s => s && io.observe(s));
    }
  };
  const faqs = () => {
    $$("details.faq").forEach(dt => {
      const sum = dt.querySelector("summary"); if (!sum) return;
      sum.addEventListener("click", e => {
        if (off()) return; e.preventDefault();
        const body = [...dt.children].filter(c => c !== sum);
        if (!dt.open) { dt.open = true; body.forEach(b => b.animate([{ height: 0, opacity: 0, transform: "translateY(-6px)" }, { height: b.scrollHeight + "px", opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" })); }
        else { const a = body.map(b => b.animate([{ height: b.scrollHeight + "px", opacity: 1 }, { height: 0, opacity: 0 }], { duration: 260, easing: "cubic-bezier(.4,0,.2,1)" })); (a[0] ? a[0].finished : Promise.resolve()).then(() => { dt.open = false; }); }
      });
    });
  };
  const velocity = () => {
    const mq = $$(".marquee"); if (!mq.length || off()) return;
    let lastY = scrollY, v = 0, raf = 0;
    const tracks = mq.map(m => m.querySelector(".track")).filter(Boolean);
    const loop = () => { raf = 0; v *= .9; const s = clamp(v, -40, 40); mq.forEach(m => m.style.setProperty("--skew", (s * -.25).toFixed(2) + "deg")); tracks.forEach(t => { const an = t.getAnimations && t.getAnimations()[0]; if (an) an.playbackRate = 1 + Math.min(4, Math.abs(s) / 6); }); if (Math.abs(v) > .1) raf = requestAnimationFrame(loop); };
    addEventListener("scroll", () => { v += (scrollY - lastY) * .35; lastY = scrollY; if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
  };
  const counters = () => {
    // numbers that flip digit by digit when they appear
    $$("[data-flip]").forEach(el => { const txt = el.textContent; el.setAttribute("aria-label", txt); el.innerHTML = [...txt].map(ch => /\d/.test(ch) ? `<span class="flip" aria-hidden="true"><span>${[...Array(10).keys()].join("<br>")}</span></span>` : `<span aria-hidden="true">${ch}</span>`).join("");
      const go = () => { let i = 0; el.querySelectorAll(".flip>span").forEach(s => { const dgt = +txt.replace(/\D/g, "")[i++]; s.style.transitionDelay = (i * .08) + "s"; s.style.transform = `translateY(-${dgt}em)`; }); };
      if (off() || !("IntersectionObserver" in window)) { go(); return; }
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { go(); io.disconnect(); } }); io.observe(el); });
  };

  /* ---------- 5. experience panel: visitors pick accent, contrast and motion ---------- */
  M.panel = () => {
    if (document.querySelector(".xp-fab")) return;
    const wrap = document.createElement("div"); wrap.className = "xp";
    const cur = () => ({ a: d.dataset.accent || "signal", c: d.dataset.contrast === "high", m: d.dataset.motion || "cinematic" });
    wrap.innerHTML = `<button class="xp-fab" type="button" aria-expanded="false" aria-controls="xpPanel" data-cursor="Style"><span class="xp-orb" aria-hidden="true"></span><span class="xp-l">Experience</span></button>
      <div class="xp-panel" id="xpPanel" role="dialog" aria-label="Experience settings" hidden>
        <div class="xp-h"><b>Make it yours</b><button class="icon-btn xp-x" type="button" aria-label="Close">✕</button></div>
        <div class="xp-g"><span class="xp-k">Accent colour</span><div class="xp-sws" role="radiogroup" aria-label="Accent colour">${Object.entries(M.ACCENTS).map(([k, [c, n]]) => `<button type="button" class="xp-sw" role="radio" data-acc="${k}" style="--c:${c}" aria-label="${n}" title="${n}"></button>`).join("")}</div></div>
        <div class="xp-g"><span class="xp-k">Motion</span><div class="seg xp-seg" role="group" aria-label="Motion">${[["cinematic", "Cinematic"], ["calm", "Calm"], ["off", "Off"]].map(([k, n]) => `<button type="button" data-mo="${k}">${n}</button>`).join("")}</div></div>
        <label class="switch xp-g"><input type="checkbox" id="xpC"><span class="track"></span>High contrast text</label>
        <p class="tiny muted" style="margin:6px 0 0">Saved on this device. Turning motion off also stops the 3D scenes.</p>
      </div>`;
    document.body.appendChild(wrap);
    const fab = wrap.querySelector(".xp-fab"), pan = wrap.querySelector(".xp-panel");
    const sync = () => { const c = cur(); wrap.querySelectorAll("[data-acc]").forEach(b => b.setAttribute("aria-checked", b.dataset.acc === c.a)); wrap.querySelectorAll("[data-mo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mo === c.m)); wrap.querySelector("#xpC").checked = c.c; };
    const open = v => { pan.hidden = !v; fab.setAttribute("aria-expanded", v); if (v) { sync(); pan.querySelector("[aria-checked=true]")?.focus(); } };
    fab.addEventListener("click", () => open(pan.hidden));
    wrap.querySelector(".xp-x").addEventListener("click", () => { open(false); fab.focus(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pan.hidden) { open(false); fab.focus(); } });
    document.addEventListener("click", e => { if (!pan.hidden && !wrap.contains(e.target)) open(false); });
    wrap.querySelectorAll("[data-acc]").forEach(b => b.addEventListener("click", () => { M.setExp({ accent: b.dataset.acc }); sync(); }));
    wrap.querySelectorAll("[data-mo]").forEach(b => b.addEventListener("click", () => { const was = cur().m; M.setExp({ motion: b.dataset.mo }); sync(); if ((was === "off") !== (b.dataset.mo === "off")) setTimeout(() => location.reload(), 250); }));
    wrap.querySelector("#xpC").addEventListener("change", e => M.setExp({ contrast: e.target.checked ? "high" : "normal" }));
  };

  M.initApp = () => { ripples(); };
  M.init = ({ panel = true } = {}) => {
    reveals(); spotlight(); ripples(); progress(); navPill(); faqs(); counters();
    parallax(); heroScroll(); velocity(); cursorLabels();
    if (panel) M.panel();
  };
})();
