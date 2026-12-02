/* AARON · venue-reply.html#<token>[.yes|.no]: the one-click page a venue owner opens from the
   AI booking request. In this prototype the request lives in the organiser's browser, so the
   page works on that device (the dashboard's "Open as the venue" button opens it). A real
   launch keeps requests on the server so the venue can answer from any device. */
(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", async () => {
    const { $, esc } = A; const root = $("#vroot");
    await A.ensureSeed();
    const [token, pre] = location.hash.slice(1).split(".");
    const it = A.venueInbox().find(x => x.token === token);
    if (!it) { root.innerHTML = `<div class="card center" style="padding:40px 24px"><h1 style="font-size:clamp(30px,5vw,48px)">Request not found</h1><p class="muted">This booking request isn't stored on this device. In the demo, open it from the organiser's dashboard (Venue &amp; run-of-show → "Open as the venue").</p><a class="btn btn-secondary" href="./">AARON home</a></div>`; return; }
    const v = VENUES.byId(it.venueId) || { name: it.venueName };
    const draw = () => {
      const done = it.status !== "pending";
      root.innerHTML = `<span class="eyebrow">Booking request</span><h1 style="font-size:clamp(34px,6vw,64px);margin-top:14px">${esc(it.event)}</h1>
        <p class="lead" style="margin-top:10px">${esc(it.organiser)} would like to book <b>${esc(v.name)}</b> on ${esc(new Date(it.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }))}.</p>
        <div class="callout demo" style="margin:18px 0">Demo: you're answering as the venue. Nothing is sent to a real venue.</div>
        ${done ? `<div class="card center" style="padding:34px 24px;border-color:${it.status === "approved" ? "rgba(67,224,160,.4)" : "rgba(255,122,133,.4)"}"><div style="font-size:46px" aria-hidden="true">${it.status === "approved" ? "✓" : "✕"}</div><h2 style="font-size:clamp(28px,4vw,40px)" role="status">${it.status === "approved" ? "Booking approved" : "Booking declined"}</h2><p class="muted">${esc(it.note || "")} ${esc(it.answeredAt || "")}</p><p class="small muted">The organiser's dashboard has been updated.</p></div>`
          : `<form class="card" id="vf"><div class="field"><label for="vn">Message to the organiser (optional)</label><textarea id="vn" placeholder="e.g. The date is free. 30% deposit to confirm, load-in from 14:00.">${pre === "no" ? "Sorry, the date is already booked." : ""}</textarea></div>
            <div class="row" style="margin-top:16px"><button type="button" class="btn btn-danger btn-lg" id="no">Decline</button><span class="spacer"></span><button type="submit" class="btn btn-primary btn-lg" id="yes">Approve booking</button></div></form>`}
        <details class="faq" style="margin-top:20px"><summary>Read the request email</summary><pre class="small" style="white-space:pre-wrap;margin-top:12px;background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:14px;padding:16px">${esc(it.subject)}\n\n${esc(it.body)}</pre></details>`;
      $("#vf")?.addEventListener("submit", e => { e.preventDefault(); answer(true); });
      $("#no")?.addEventListener("click", () => answer(false));
      if (!done && pre === "yes") $("#yes").focus();
    };
    const answer = yes => { const r = A.answerVenue(token, yes, $("#vn").value.trim()); if (r.ok) { Object.assign(it, r.item); if (yes) PAY.confetti(); } draw(); };
    draw();
  });
})();
