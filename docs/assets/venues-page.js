/* AARON · venues.html: searchable Riga venue directory. */
(function () {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = s => document.querySelector(s);
  document.addEventListener("DOMContentLoaded", () => {
    const V = window.VENUES; let type = "";
    $("#vtype").innerHTML = [["", "All"], ...Object.entries(V.TYPES)].map(([k, l]) => `<button type="button" class="chip ${k === type ? "on" : ""}" data-t="${k}" aria-pressed="${k === type}">${esc(l)}</button>`).join("");
    const card = v => `<article class="vcard reveal in" id="${v.id}"><div class="vart"><canvas data-art="${v.id}" data-label="${esc(V.TYPES[v.type])}"></canvas><span class="vt badge ${v.kind === "sample" ? "demo" : "line"}">${v.kind === "sample" ? "Sample" : "Listed"}</span></div>
      <div class="vbody"><h3 style="font-size:19px">${esc(v.name)}</h3><div class="vmeta"><span>${esc(V.TYPES[v.type])}</span><span>${esc(v.area)}</span><span title="${esc(v.capSource)}">up to ${v.capacity.toLocaleString("en-US")}${v.capSource === "AARON estimate" ? " (est.)" : ""}</span></div>
        <p class="small muted" style="margin:4px 0 0">${esc(v.note)}</p>
        <div class="vfoot"><div><div class="vprice">${V.rateText(v)}</div><div class="tiny muted">per evening · ${esc(V.rateLabel(v))}</div></div><span class="spacer"></span>
          <button type="button" class="btn btn-sm btn-secondary" data-more="${v.id}">Details</button><a class="btn btn-sm btn-primary" href="app.html#/buy/v/${encodeURIComponent(v.id)}">Book</a></div></div></article>`;
    const draw = () => {
      const list = V.search({ q: $("#vq").value, type, minCap: +$("#vcap").value, kind: $("#vkind").value });
      $("#vcount").textContent = `${list.length} venue${list.length === 1 ? "" : "s"}`;
      $("#vlist").innerHTML = list.map(card).join("") || `<div class="card empty" style="grid-column:1/-1">No venue matches. Try fewer filters, or ask AARON on <a href="https://wa.me/37125449941" target="_blank" rel="noopener">WhatsApp</a>.</div>`;
      document.querySelectorAll("#vlist canvas[data-art]").forEach(c => FX.art(c, c.dataset.art, { label: c.dataset.label }));
      document.querySelectorAll("[data-more]").forEach(b => b.addEventListener("click", () => more(V.byId(b.dataset.more))));
    };
    const more = v => {
      const d = $("#vdlg");
      $("#vdlgBody").innerHTML = `<div class="modal-head"><h3>${esc(v.name)}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
        <div class="vart" style="height:150px;border-radius:16px;overflow:hidden;margin-bottom:16px"><canvas data-art="${v.id}" data-label="${esc(V.TYPES[v.type])}" style="width:100%;height:100%"></canvas></div>
        <table class="t"><tbody>
          <tr><td class="muted">Type</td><td>${esc(V.TYPES[v.type])}</td></tr>
          <tr><td class="muted">Area</td><td>${esc(v.area)}</td></tr>
          <tr><td class="muted">Address</td><td>${esc(v.address || "Not listed publicly: see the venue's own page")}</td></tr>
          <tr><td class="muted">Capacity</td><td>up to ${v.capacity.toLocaleString("en-US")} <span class="tiny muted">(${esc(v.capSource)})</span></td></tr>
          <tr><td class="muted">Rent guide</td><td>${V.rateText(v)} per evening <span class="tiny muted">(${esc(V.rateLabel(v))})</span></td></tr>
          <tr><td class="muted">Contact</td><td>${v.contact.person ? esc(v.contact.person) + "<br>" : ""}${v.contact.email ? esc(v.contact.email) + "<br>" : ""}${v.website ? `<a href="https://${esc(v.website)}" target="_blank" rel="noopener nofollow">${esc(v.website)}</a>` : esc(v.contact.how)}</td></tr>
          <tr><td class="muted">Source</td><td>${esc(v.source)}</td></tr>
        </tbody></table>
        <p class="small muted" style="margin-top:14px">${esc(v.note)}</p>
        <div class="row" style="margin-top:18px;justify-content:flex-end"><a class="btn btn-secondary" href="https://wa.me/37125449941?text=${encodeURIComponent("Hi AARON, I'm interested in " + v.name + " for an event.")}" target="_blank" rel="noopener">Ask AARON</a><a class="btn btn-primary" href="app.html#/buy/v/${encodeURIComponent(v.id)}">Book this venue</a></div>`;
      d.showModal(); FX.art(d.querySelector("canvas"), v.id, { label: V.TYPES[v.type] });
      d.querySelector("[data-close]").addEventListener("click", () => d.close());
    };
    $("#vdlg").addEventListener("click", e => { if (e.target.id === "vdlg") e.target.close(); });
    $("#vtype").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; type = b.dataset.t; document.querySelectorAll("#vtype .chip").forEach(c => { const on = c.dataset.t === type; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); }); draw(); });
    ["#vq", "#vcap", "#vkind"].forEach(s => $(s).addEventListener("input", draw));
    draw(); FX.init(); FX.field($("#fx"), { intensity: .7 }); if (window.MOTION) MOTION.init(); if (window.LIVE) LIVE.on(({ keys }) => { if (keys.includes("aaron-site")) draw(); });
    if (location.hash) { const v = V.byId(location.hash.slice(1)); if (v) { setTimeout(() => { document.getElementById(v.id)?.scrollIntoView({ block: "center" }); more(v); }, 200); } }
  });
})();
