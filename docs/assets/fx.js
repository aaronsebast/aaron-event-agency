/* AARON · motion layer for the public pages.
   - FX.field(canvas): a live WebGL "afterglow" field (flowing light, like stage haze lit by an
     LED wall) that bends toward the pointer. Pauses off-screen, respects reduced motion,
     and falls back to a CSS gradient when WebGL is missing.
   - FX.init(): nav state, mobile menu, scroll reveals, split headlines, magnetic buttons,
     pointer glow on cards and a small blend-mode cursor on desktop. */
(function () {
  "use strict";
  const FX = window.FX = {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "off";

  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FRAG = `precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform float s;uniform float k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){v+=a*n(p);p=R*p*2.02;a*=.5;}return v;}
vec3 pal(float x){
  vec3 a=vec3(1.,.36,.78),b=vec3(.55,.49,1.),c=vec3(.25,.9,.88),d=vec3(.71,.95,.42);
  x=fract(x);
  return x<.33?mix(a,b,x/.33):x<.66?mix(b,c,(x-.33)/.33):mix(c,d,(x-.66)/.34)*.9+a*.1*(x-.66);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 mm=(m-.5*r)/r.y;
  float d=length(uv-mm);
  uv+= (uv-mm)*.18*exp(-d*3.)*k;
  float T=t*.06+s*.0006;
  vec2 q=vec2(fbm(uv*1.4+T),fbm(uv*1.4-T+3.1));
  vec2 w=vec2(fbm(uv*1.8+q*2.2+vec2(1.7,9.2)+T*1.3),fbm(uv*1.8+q*2.2+vec2(8.3,2.8)-T));
  float f=fbm(uv*1.6+w*2.4);
  vec3 col=pal(f*1.25+w.x*.6+T*.5);
  float band=smoothstep(.15,.95,f)*smoothstep(1.25,.1,length(uv*vec2(.75,1.15)+vec2(0.,.08)));
  col*=band*1.25;
  col+=pal(w.y+.4)*pow(max(0.,1.-d*1.6),3.)*.35*k;
  float g=pow(fbm(uv*30.+t*.4),8.)*12.*band;
  col+=vec3(g);
  col=mix(vec3(.027,.027,.047),col,.92);
  col*=1.-.35*length(gl_FragCoord.xy/r-.5);
  gl_FragColor=vec4(col,1.);
}`;

  FX.field = (canvas, { intensity = 1 } = {}) => {
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, desynchronized: true, powerPreference: "high-performance" });
    if (!gl) { canvas.style.background = "radial-gradient(60% 60% at 30% 30%,rgba(255,92,200,.35),transparent 70%),radial-gradient(60% 60% at 70% 60%,rgba(63,230,224,.3),transparent 70%),#07070C"; return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n), uR = U("r"), uT = U("t"), uM = U("m"), uS = U("s"), uK = U("k");
    let W = 0, H = 0, mx = 0, my = 0, tx = 0, ty = 0, on = true, t0 = performance.now(), raf = 0;
    // adaptive resolution: the field is soft, so it renders below screen resolution and is upscaled;
    // the scale drops when frames run slow and creeps back up when there's headroom, to hold the display's refresh rate
    const maxScale = Math.min(window.devicePixelRatio || 1, 1.5) * (innerWidth < 700 ? .6 : .8);
    let scale = maxScale, slow = 0, fast = 0, last = 0;
    const size = () => { const b = canvas.getBoundingClientRect(); W = Math.max(1, Math.round(b.width * scale)); H = Math.max(1, Math.round(b.height * scale)); canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); if (!tx) { tx = mx = W * .62; ty = my = H * .55; } };
    size(); addEventListener("resize", size, { passive: true });
    addEventListener("pointermove", e => { const b = canvas.getBoundingClientRect(); tx = (e.clientX - b.left) * scale; ty = (b.bottom - e.clientY) * scale; }, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { on = es[0].isIntersecting; if (on && !raf && !reduce) loop(); }).observe(canvas);
    const frame = now => {
      const dt = last ? Math.min(100, now - last) : 16.7; last = now;
      if (dt > 21) { slow++; fast = 0; } else if (dt < 15) { fast++; slow = 0; } else { slow = fast = 0; }
      if (slow > 20 && scale > .3) { scale = Math.max(.3, scale * .8); size(); slow = 0; }
      else if (fast > 240 && scale < maxScale) { scale = Math.min(maxScale, scale * 1.1); size(); fast = 0; }
      const ease = 1 - Math.pow(.94, dt / 16.7);   // same glide at 60, 90, 120 or 144 Hz
      mx += (tx - mx) * ease; my += (ty - my) * ease;
      gl.uniform2f(uR, W, H); gl.uniform1f(uT, reduce ? 12 : (now - t0) / 1000); gl.uniform2f(uM, mx, my); gl.uniform1f(uS, scrollY); gl.uniform1f(uK, intensity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = now => { raf = 0; if (!on || document.hidden || canvas.dataset.paused) { last = 0; return; } frame(now || performance.now()); raf = requestAnimationFrame(loop); };
    canvas._resume = () => { if (!raf && !reduce && on) loop(); };
    if (reduce) frame(performance.now()); else loop();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && on && !raf && !reduce) loop(); });
  };

  /* small generative "poster" art on a 2D canvas, seeded so each event/venue keeps its look */
  FX.art = (canvas, seed = "aaron", { label = "" } = {}) => {
    if (!canvas) return; const dpr = Math.min(devicePixelRatio || 1, 2);
    const b = canvas.getBoundingClientRect(), w = Math.max(10, b.width || canvas.width), hgt = Math.max(10, b.height || canvas.height);
    canvas.width = w * dpr; canvas.height = hgt * dpr; const x = canvas.getContext("2d"); x.scale(dpr, dpr);
    let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const cols = ["#FF5CC8", "#8B7DFF", "#3FE6E0", "#B6F36A", "#FFB547", "#5B8CFF"];
    x.fillStyle = "#0C0B18"; x.fillRect(0, 0, w, hgt);
    for (let i = 0; i < 5; i++) { const cx = rnd() * w, cy = rnd() * hgt, rr = (.35 + rnd() * .6) * Math.max(w, hgt); const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); const c = cols[Math.floor(rnd() * cols.length)]; g.addColorStop(0, c + "CC"); g.addColorStop(1, c + "00"); x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.fillRect(0, 0, w, hgt); }
    x.globalCompositeOperation = "source-over"; x.strokeStyle = "rgba(255,255,255,.12)"; x.lineWidth = 1;
    const kind = Math.floor(rnd() * 3);
    for (let i = 0; i < 14; i++) { x.beginPath(); if (kind === 0) { const yy = hgt * (i / 14) + rnd() * 6; x.moveTo(0, yy); x.bezierCurveTo(w * .3, yy - 30 * rnd(), w * .7, yy + 30 * rnd(), w, yy); } else if (kind === 1) { x.arc(w * .75, hgt * .5, 10 + i * 9, 0, Math.PI * 2); } else { x.moveTo(w * (i / 14), 0); x.lineTo(w * (i / 14) + 40, hgt); } x.stroke(); }
    if (label) { x.fillStyle = "rgba(255,255,255,.9)"; x.font = `800 ${Math.round(hgt * .22)}px Syne, Inter, sans-serif`; x.textBaseline = "bottom"; x.fillText(label, 14, hgt - 10); }
  };

  /* ---------- page behaviours ---------- */
  /* split a headline into words that rise in (also used again after a language switch) */
  FX.split = el => {
    const walk = node => [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) { const frag = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(part => { if (/^\s+$/.test(part) || !part) { frag.appendChild(document.createTextNode(part)); return; } const o = document.createElement("span"); o.className = "split-word"; const i = document.createElement("span"); i.textContent = part; o.appendChild(i); frag.appendChild(o); }); c.replaceWith(frag); }
      else if (c.nodeType === 1 && !c.classList.contains("it")) walk(c);
      else if (c.nodeType === 1) { const o = document.createElement("span"); o.className = "split-word"; c.replaceWith(o); const i = document.createElement("span"); i.appendChild(c); o.appendChild(i); }
    });
    walk(el); let d = 0; el.querySelectorAll(".split-word>span").forEach(s => { s.style.transitionDelay = (d += 0.06) + "s"; });
    el.classList.add("reveal");
  };
  FX.init = () => {
    const nav = document.querySelector(".nav");
    if (nav) addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 8), { passive: true });
    const mb = document.querySelector(".menu-btn"), mm = document.querySelector(".mobile-menu");
    if (mb && mm) { mb.addEventListener("click", () => { const o = mm.classList.toggle("open"); mb.setAttribute("aria-expanded", o); }); mm.addEventListener("click", e => { if (e.target.closest("a")) { mm.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); } }); }
    // split headlines into words that rise in
    document.querySelectorAll("[data-split]").forEach(el => FX.split(el));
    const els = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && !reduce) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); els.forEach(e => io.observe(e)); }
    else els.forEach(e => e.classList.add("in"));
    // count-up numbers
    document.querySelectorAll("[data-count]").forEach(el => {
      const to = Number(el.dataset.count), pre = el.dataset.pre || "", suf = el.dataset.suf || "";
      const run = () => { if (reduce) { el.textContent = pre + to.toLocaleString("en-US") + suf; return; } const t0 = performance.now(); const tick = n => { const p = Math.min(1, (n - t0) / 1400), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + Math.round(to * e).toLocaleString("en-US") + suf; if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
      if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { run(); io.disconnect(); } }); io.observe(el); } else run();
    });
    const fine = matchMedia("(pointer:fine)").matches;
    // pointer glow on cards
    document.addEventListener("pointermove", e => { const c = e.target.closest && e.target.closest(".service,.vcard"); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - b.left) + "px"); c.style.setProperty("--my", (e.clientY - b.top) + "px"); }, { passive: true });
    if (!fine || reduce) return;
    // magnetic buttons
    document.querySelectorAll(".btn-lg,.magnetic").forEach(b => {
      let q = 0, ev = null;
      b.addEventListener("pointermove", e => { ev = e; if (q) return; q = requestAnimationFrame(() => { q = 0; const r = b.getBoundingClientRect(); b.style.transform = `translate3d(${(ev.clientX - r.left - r.width / 2) * .18}px,${(ev.clientY - r.top - r.height / 2) * .3}px,0)`; }); }, { passive: true });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
    // tilt cards
    document.querySelectorAll(".tilt").forEach(c => {
      let q = 0, ev = null;
      c.addEventListener("pointermove", e => { ev = e; if (q) return; q = requestAnimationFrame(() => { q = 0; const r = c.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width - .5, py = (ev.clientY - r.top) / r.height - .5; c.style.transform = `perspective(900px) rotateX(${-py * 7}deg) rotateY(${px * 9}deg)`; }); }, { passive: true });
      c.addEventListener("pointerleave", () => { c.style.transform = ""; });
    });
    // blend cursor
    const dot = document.createElement("div"); dot.className = "cursor-dot"; dot.setAttribute("aria-hidden", "true"); document.body.appendChild(dot);
    let cx = -100, cy = -100, x = -100, y = -100;
    addEventListener("pointermove", e => { cx = e.clientX; cy = e.clientY; const t = e.target.closest && e.target.closest("a,button,.vcard,input,select,textarea"); dot.classList.toggle("big", !!t && !t.matches("input,select,textarea")); }, { passive: true });
    // runs only while the dot is still catching up, with frame-rate independent easing
    let raf = 0, prev = 0;
    const loop = now => { const dt = prev ? Math.min(64, now - prev) : 16.7; prev = now; const k = 1 - Math.pow(.78, dt / 16.7);
      x += (cx - x) * k; y += (cy - y) * k; dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (Math.abs(cx - x) + Math.abs(cy - y) > .3) raf = requestAnimationFrame(loop); else { raf = 0; prev = 0; } };
    addEventListener("pointermove", () => { if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
  };
})();
