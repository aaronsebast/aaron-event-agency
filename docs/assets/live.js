/* AARON · live updates.
   When the owner (or an organiser) changes something, every other open page sees it straight away:
   - same browser, other tabs: the browser's "storage" event fires the moment data is saved;
   - other devices: with the Google backend connected, pages ask Google for changes
     (every 2 minutes and whenever the tab comes back into view: the organiser's own event through
     its workspace key, and the owner's public settings, like cancelled events and venues).
   Pages subscribe with LIVE.on(fn); fn gets { keys: [...], remote: bool }. */
(function () {
  "use strict";
  const subs = [], WATCH = /^aaron-(ws-|customers$|site$|trash$|events$|venue-inbox$|sessions$)/;
  let pending = new Set(), timer = 0;
  const flush = remote => { const keys = [...pending]; pending = new Set(); timer = 0; subs.forEach(fn => { try { fn({ keys, remote }); } catch (e) { console.warn(e); } }); };
  const queue = (key, remote) => { pending.add(key); clearTimeout(timer); timer = setTimeout(() => flush(remote), 120); };
  addEventListener("storage", e => { if (e.key && WATCH.test(e.key)) { if (e.key === "aaron-site" && window.VENUES && VENUES.applyOverrides) { try { VENUES.applyOverrides((JSON.parse(e.newValue || "{}").venues) || {}); } catch (x) {} } queue(e.key, false); } });
  const LIVE = window.LIVE = { on(fn) { subs.push(fn); }, ping(key) { queue(key, true); }, watching: [] };

  // other devices, through the backend (only when it's connected in this browser)
  async function poll() {
    if (document.hidden) return;
    // public pages without the app engine still learn about cancelled events and venue changes
    if (!window.A) {
      const url = window.AARON_BACKEND; if (!url) return;
      try { const r = await (await fetch(url, { method: "POST", body: JSON.stringify({ action: "config" }) })).json(); const cur = JSON.parse(localStorage.getItem("aaron-site") || "{}");
        if (r.ok && r.config && String(r.config.updatedAt || "") > String(cur.updatedAt || "")) { localStorage.setItem("aaron-site", JSON.stringify(r.config)); if (window.VENUES && VENUES.applyOverrides) VENUES.applyOverrides(r.config.venues); queue("aaron-site", true); } } catch (e) {}
      return;
    }
    if (!A.bridgeReady()) return;
    try {
      if (A.pullSite && await A.pullSite()) queue("aaron-site", true);
      for (const id of LIVE.watching) {
        const ws = A.getWs(id); if (!ws || !ws.cloud) continue;
        const before = ws.updatedAt, w = await A.pullCloud(ws);
        if (w && w.updatedAt !== before) queue(A.wsKey(id), true);
      }
    } catch (e) {}
  }
  setTimeout(poll, 1500);
  setInterval(poll, 120000);   // every 2 minutes: Google Apps Script has a daily run-time quota, so we don't hammer it
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
})();
