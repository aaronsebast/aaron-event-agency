/* AARON · website language switcher (EN, LV, RU, UK, DE, FR, ES).
   Translations live in lang-data.js, keyed by the English text on the page. Text that has no
   translation stays in English. Content added later by scripts (plans, venue cards, chat) is
   translated as it appears. The choice is shared with the ticket shop (localStorage "aaron-lang"). */
(function () {
  "use strict";
  const D = window.LANG_DATA; if (!D) return;
  const KEY = "aaron-lang", ATTRS = ["placeholder", "aria-label", "title"];
  const pick = () => { try { const s = localStorage.getItem(KEY); if (s && D.langs[s]) return s; } catch (e) {} const n = (navigator.language || "en").slice(0, 2).toLowerCase(); return D.langs[n] ? n : "en"; };
  let lang = pick();
  const col = () => D.order.indexOf(lang);
  const norm = s => String(s).replace(/\s+/g, " ").trim();
  const tr = en => { if (lang === "en") return null; const row = D.t[norm(en)]; return (row && row[col()]) || null; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const srcText = new WeakMap(), srcAttr = new WeakMap(), splitSrc = new WeakMap();
  const skip = el => !el || el.closest("script,style,svg,.lang-sel,[data-split],[data-no-tr]");

  function text(n) {
    if (skip(n.parentElement)) return;
    let en = srcText.get(n);
    if (en === undefined) { en = n.nodeValue; if (!/[A-Za-z]/.test(en)) return; srcText.set(n, en); }
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(en), t = tr(m[2]);
    const out = t ? m[1] + t + m[3] : en;
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function attrs(el) {
    if (skip(el)) return;
    let o = srcAttr.get(el);
    if (!o) { o = {}; ATTRS.forEach(a => { const v = el.getAttribute(a); if (v && /[A-Za-z]/.test(v)) o[a] = v; }); srcAttr.set(el, o); }
    for (const a in o) { const t = tr(o[a]); el.setAttribute(a, t || o[a]); }
  }
  function split(el, resplit) {
    let s = splitSrc.get(el);
    if (!s) { s = { html: el.innerHTML, key: norm(el.textContent) }; splitSrc.set(el, s); }
    const row = lang !== "en" && D.split[s.key], t = row && row[col()];
    el.innerHTML = t ? esc(t).replace(/\*(.+?)\*/, '<span class="it">$1</span>') : s.html;
    if (resplit && window.FX && FX.split) FX.split(el);
  }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || skip(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(text);
    [root, ...root.querySelectorAll("[placeholder],[aria-label],[title]")].forEach(el => { if (el.nodeType === 1 && ATTRS.some(a => el.hasAttribute(a))) attrs(el); });
  }
  function apply(resplit) {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-split]").forEach(el => split(el, resplit));
    walk(document.body);
    document.querySelectorAll(".lang-sel select").forEach(s => { s.value = lang; });
  }
  function control() {
    const wrap = document.createElement("label"); wrap.className = "lang-sel";
    wrap.innerHTML = `<span class="sr-only">Language</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21M12 3C9.4 5.6 8.2 8.6 8.2 12s1.2 6.4 3.8 9"/></svg>
      <select aria-label="Language">${Object.entries(D.langs).map(([k, v]) => `<option value="${k}" lang="${k}">${k.toUpperCase()} · ${esc(v)}</option>`).join("")}</select>`;
    wrap.querySelector("select").addEventListener("change", e => {
      lang = e.target.value; try { localStorage.setItem(KEY, lang); } catch (err) {}
      apply(true);
      document.dispatchEvent(new CustomEvent("aaron:lang", { detail: lang }));
    });
    return wrap;
  }
  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector(".nav .wrap"), anchor = nav && (nav.querySelector(".spacer") || nav.lastElementChild);
    if (anchor) anchor.after(control());
    document.querySelectorAll("[data-split]").forEach(el => split(el, false));   // before fx.js splits it into words
    apply(false);
    new MutationObserver(ms => { if (lang === "en") return; ms.forEach(m => m.addedNodes.forEach(walk)); }).observe(document.body, { childList: true, subtree: true });
  });
  window.LANG = { get: () => lang, t: en => tr(en) || en };
})();
