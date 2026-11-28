// Builds the Producer's morning brief as an email (HTML + plain text).
const CORE = require("./core");
const { NAME, nice } = require("./agents");
const eur = CORE.eur;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function compose({ D, R, out, ledger, today, mode, dashboardUrl, sheetUrl }) {
  const pm = out.pm, T = R.T, Bu = R.Bu, E = D.event;
  const daysTo = CORE.daysBetween(today, E.date);
  const dayName = new Date(today + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const subject = `${mode === "dry-run" ? "[Dry run] " : ""}${E.name} · Producer's brief · ${dayName}`;
  const flagged = ledger.filter(r => r.id !== "pm" && r.status !== "Completed");
  const noteFor = f => (pm?.agent_reviews || []).find(r => r.agent === f.id || NAME[r.agent] === f.agent)?.note || f.task;
  const nums = [[T.sold, `of ${T.cap} sold`], [eur(T.revenue), "tickets"], [T.selloutDate ? nice(T.selloutDate) : "n/a", "sell-out"], [daysTo, "days to go"]];

  const text = [
    "Good morning Aaron,", "", pm ? pm.headline : "The Producer's review failed today, so here are the raw numbers only.", "",
    `Sold: ${T.sold} of ${T.cap} · Tickets: ${eur(T.revenue)} · Sell-out forecast: ${nice(T.selloutDate)} · Break-even: ${Bu.gapToBreakEven <= 0 ? "reached" : nice(Bu.beDate)} · ${daysTo} days to go`, "",
    ...(pm ? ["HOW TODAY'S FINDINGS CONNECT", ...(pm.links || []).map(l => "- " + l), "",
      "WHAT NEEDS DOING", ...(pm.next_actions || []).map(a => `- ${a.due}: ${a.action} (${a.owner})`), "",
      "RISKS", ...(pm.risks || []).map(r => "- " + r), ""] : []),
    ...(flagged.length ? ["HELD BACK FOR YOUR REVIEW", ...flagged.map(f => `- ${f.agent}: ${noteFor(f)}`), ""] : []),
    ...(sheetUrl ? ["Ledger: " + sheetUrl] : []), ...(dashboardUrl ? ["Dashboard: " + dashboardUrl] : []), "", "Your Event Producer",
  ].join("\n");

  // Kept deliberately plain (white background, one column, few links) so Gmail delivers it
  // to the inbox instead of treating a new automatic sender as a newsletter.
  const h4 = "font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8A6A2E;margin:22px 0 6px";
  const list = items => `<ul style="padding-left:20px;margin:0">${items.map(i => `<li style="margin:4px 0">${i}</li>`).join("")}</ul>`;
  const links = [sheetUrl && `<a href="${esc(sheetUrl)}">Open the ledger</a>`, dashboardUrl && `<a href="${esc(dashboardUrl)}">Open the dashboard</a>`].filter(Boolean).join(" · ");
  const html = `<div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.5;color:#2A231B;max-width:600px">
<p style="margin:0 0 4px;font-size:13px;letter-spacing:3px;color:#8A6A2E">AARON · AI EVENT PRODUCTION AGENCY</p>
<p style="margin:0 0 18px;font-size:13px;color:#7C705E">${esc(E.name)} · ${esc(dayName)}</p>
<p>Good morning Aaron,</p>
<p style="font-size:19px;font-style:italic">${esc(pm ? pm.headline : "The Producer's review failed today, so here are the raw numbers only.")}</p>
<p style="border-top:1px solid #D9CCB0;border-bottom:1px solid #D9CCB0;padding:10px 0">${nums.map(([v, l]) => `<b>${esc(v)}</b> ${esc(l)}`).join(" &nbsp;·&nbsp; ")}</p>
${pm ? `<p style="${h4}">How today's findings connect</p>${list((pm.links || []).map(esc))}
<p style="${h4}">What needs doing</p>${list((pm.next_actions || []).map(a => `<b>${esc(a.due)}</b>: ${esc(a.action)} <i>(${esc(a.owner)})</i>`))}
<p style="${h4}">Risks I'm watching</p>${list((pm.risks || []).map(esc))}` : ""}
${flagged.length ? `<p style="${h4}">Held back for your review</p>${list(flagged.map(f => `${esc(f.agent)}: ${esc(noteFor(f))}`))}` : ""}
${links ? `<p style="margin-top:22px">${links}</p>` : ""}
<p style="margin-top:22px;font-style:italic">With care,<br>Your Event Producer</p>
<p style="font-size:12px;color:#7C705E;margin-top:24px">Sent automatically by the AARON agency. ${esc(E.name)} is a fictional example event.</p>
</div>`;
  return { subject, html, text };
}

module.exports = { compose };
