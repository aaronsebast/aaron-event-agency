/* AARON · verify.html#v1.<data>.<signature>: what a phone camera / Google Lens opens.
   1. Checks the signature, so an edited or made-up link shows "not valid".
   2. On a device that holds the event (the organiser's door device in this prototype) it also
      checks the order: refunded, already used, or "check in" (once per ticket). */
(function () {
  "use strict";
  const t = (k, v) => I18N.t(k, v);
  document.addEventListener("DOMContentLoaded", async () => {
    const { $, esc } = A; const root = $("#vroot"), sw = $("#langSw");
    await A.ensureSeed();
    const res = await TICKETS.read(location.hash.slice(1));
    const draw = () => {
      sw.innerHTML = I18N.switcher(); I18N.bind(sw, draw);
      if (!res.ok) {
        root.innerHTML = `<div class="card center" style="padding:40px 24px;border-color:rgba(255,122,133,.4)"><div style="width:84px;height:84px;margin:0 auto;border-radius:50%;background:var(--bad-bg);display:grid;place-items:center;font-size:40px;color:var(--bad)" aria-hidden="true">✕</div><h1 style="font-size:clamp(32px,6vw,52px);margin-top:18px">${esc(t("vBad"))}</h1><p class="muted">${esc(t("vBadText"))}</p></div>`;
        return;
      }
      const d = res.data, ws = A.getWs(d.e), order = ws && ws.orders.find(o => o.code === d.o), tk = order && (order.tickets || []).find(x => x.id === d.t);
      const evSt = A.eventStatus ? A.eventStatus(d.e) : "active", off = evSt === "cancelled" || evSt === "deleted" || (ws && ws.status === "cancelled");
      const state = off ? "refunded" : !ws || !order ? "sig" : order.status !== "paid" ? "refunded" : tk && tk.used ? "used" : "ok";
      const col = { ok: "var(--ok)", sig: "var(--ok)", used: "var(--warn)", refunded: "var(--bad)" }[state];
      const head = { ok: t("vOk"), sig: t("vOk"), used: t("vUsed"), refunded: t("vRefunded") }[state];
      const when = new Date(d.d + "T12:00:00Z").toLocaleDateString({ en: "en-GB", lv: "lv-LV", ru: "ru-RU" }[I18N.lang], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
      root.innerHTML = `<div class="ticket"><div class="top" style="text-align:center;padding:36px 24px">
          <div style="width:96px;height:96px;margin:0 auto;border-radius:50%;background:${col};display:grid;place-items:center;box-shadow:0 0 60px -6px ${col}" aria-hidden="true">${state === "refunded" ? '<span style="font-size:44px;color:#0A0A12">✕</span>' : state === "used" ? '<span style="font-size:44px;color:#0A0A12">!</span>' : '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0A0A12" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>'}</div>
          <h1 style="font-size:clamp(34px,7vw,60px);margin-top:18px" role="status">${esc(head)}</h1>${off ? `<p style="margin:8px 0 0;color:var(--bad)"><b>${esc(evSt === "deleted" ? "This event was removed." : "This event was cancelled.")}</b></p>` : ""}<p style="margin:8px 0 0;color:var(--ink2)">${esc(d.n)}</p></div>
        <div class="perf"></div>
        <div style="padding:22px 26px"><table class="t"><tbody>
          <tr><td class="muted">${esc(t("vHolder"))}</td><td><b>${esc(d.h)}</b></td></tr>
          <tr><td class="muted">${esc(t("vTier"))}</td><td>${esc(d.tr)} · ${esc(d.i)}</td></tr>
          <tr><td class="muted">${esc(t("vWhen"))}</td><td>${esc(when)} · ${esc(t("doors"))} ${esc(d.dr)}</td></tr>
          <tr><td class="muted">${esc(t("vWhere"))}</td><td>${esc(d.vn)}</td></tr>
          <tr><td class="muted">${esc(t("vOrder"))}</td><td class="mono">${esc(d.o)}</td></tr>
          <tr><td class="muted">${esc(t("vTicket"))}</td><td class="mono">${esc(d.t)}</td></tr></tbody></table>
          ${state === "ok" && tk ? `<button class="btn btn-primary btn-lg" style="width:100%;margin-top:18px" id="ci">${esc(t("vCheck"))}</button>` : ""}
          ${state === "used" && tk ? `<p class="small muted center" style="margin-top:14px">${esc(tk.usedAt || "")}</p>` : ""}
          ${state === "sig" ? `<p class="small muted" style="margin-top:16px">${esc(t("vOffline"))}</p>` : ""}
          <div class="msg ok center" id="cim" role="status" style="margin-top:12px"></div></div></div>`;
      $("#ci")?.addEventListener("click", () => {
        const w = A.getWs(d.e), o = w.orders.find(x => x.code === d.o), k = o.tickets.find(x => x.id === d.t);
        if (k.used) { draw(); return; }
        k.used = true; k.usedAt = A.stamp(); o.checkedIn = o.tickets.filter(x => x.used).length; w.inside = (w.inside || 0) + 1;
        A.log(w, "Crowd Safety Planner", `${o.buyer.name} checked in (${k.tier}, ticket ${k.n}/${k.of}). Inside: ${w.inside}.`);
        A.saveWs(w); $("#ci").remove(); $("#cim").textContent = t("vChecked");
      });
    };
    draw();
  });
})();
