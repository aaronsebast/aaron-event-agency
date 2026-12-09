/* AARON · visitor experience settings, applied before the first paint.
   Loaded in <head> without defer so there's no flash of the wrong colours.
   Stored in localStorage "aaron-experience": { accent, contrast, motion }.
   The intro loader plays once per browser tab, only on pages with <html data-intro>. */
(function () {
  var d = document.documentElement, p = {};
  try { p = JSON.parse(localStorage.getItem("aaron-experience") || "{}") || {}; } catch (e) {}
  var reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  var motion = reduce ? "off" : (p.motion === "calm" || p.motion === "off" ? p.motion : "cinematic");
  d.setAttribute("data-accent", /^(signal|aurora|ember|ice|rose)$/.test(p.accent || "") ? p.accent : "signal");
  d.setAttribute("data-motion", motion);
  if (p.contrast === "high") d.setAttribute("data-contrast", "high");
  var seen = null;
  try { seen = sessionStorage.getItem("aaron-intro"); } catch (e) {}
  if (!seen && motion !== "off" && d.hasAttribute("data-intro")) {
    d.classList.add("ld");
    // never let the intro block the page, even if a script fails
    setTimeout(function () { d.classList.remove("ld"); }, 6000);
  }
})();
