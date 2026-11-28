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

  const S = {
    wrap: "background:#0D0B09;padding:28px 12px;font-family:Georgia,'Times New Roman',serif",
    card: "max-width:640px;margin:0 auto;background:#F6F0E3;color:#2A231B;border:1px solid #CBBE9F",
    h4: "font-family:Arial,sans-serif;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#8A6A2E;margin:22px 0 8px",
    li: "margin:5px 0;font-size:16px;line-height:1.5",
  };
  const list = items => `<ul style="padding-left:20px;margin:0">${items.map(i => `<li style="${S.li}">${i}</li>`).join("")}</ul>`;
  const html = `<div style="${S.wrap}"><div style="${S.card}">
  <div style="text-align:center;padding:30px 24px 14px">
    <div style="display:inline-block;width:46px;height:46px;line-height:46px;border:1px solid #A8874A;border-radius:50%;font-size:24px;color:#8A6A2E">A</div>
    <div style="font-size:20px;letter-spacing:5px;margin-top:8px">AARON</div>
    <div style="font-family:Arial,sans-serif;font-size:10px;letter-spacing:3px;color:#7C705E;text-transform:uppercase">AI Event Production Agency</div>
  </div>
  <div style="padding:6px 32px 32px;font-size:17px;line-height:1.55">
    <p style="margin:0 0 12px">Good morning Aaron,</p>
    <p style="margin:0 0 16px;font-size:21px;font-style:italic;line-height:1.35;color:#3A2E20">${esc(pm ? pm.headline : "The Producer's review failed today, so here are the raw numbers only.")}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #D9CCB0;border-bottom:1px solid #D9CCB0;margin:6px 0 4px"><tr>
      ${nums.map(([v, l]) => `<td align="center" style="padding:12px 4px"><div style="font-size:24px">${esc(v)}</div><div style="font-family:Arial,sans-serif;font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#7C705E">${esc(l)}</div></td>`).join("")}
    </tr></table>
    ${pm ? `<div style="${S.h4}">How today's findings connect</div>${list((pm.links || []).map(esc))}
    <div style="${S.h4}">What needs doing</div>${list((pm.next_actions || []).map(a => `<b>${esc(a.due)}</b> · ${esc(a.action)} <i style="color:#7C705E">(${esc(a.owner)})</i>`))}
    <div style="${S.h4}">Risks I'm watching</div>${list((pm.risks || []).map(esc))}` : ""}
    ${flagged.length ? `<div style="${S.h4}">Held back for your review</div>${list(flagged.map(f => `${esc(f.agent)}: ${esc(noteFor(f))}`))}` : ""}
    <p style="margin:24px 0 0;font-family:Arial,sans-serif;font-size:13px">
      ${sheetUrl ? `<a href="${esc(sheetUrl)}" style="color:#8A6A2E">Open the ledger</a>` : ""}${sheetUrl && dashboardUrl ? " &nbsp;·&nbsp; " : ""}${dashboardUrl ? `<a href="${esc(dashboardUrl)}" style="color:#8A6A2E">Open the dashboard</a>` : ""}
    </p>
    <p style="margin:22px 0 0;font-style:italic">With care,<br>Your Event Producer</p>
  </div></div>
  <p style="text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#6F6656;margin:14px 0 0">Sent automatically by the AARON agency · ${esc(E.name)} is a fictional example event</p></div>`;
  return { subject, html, text };
}

module.exports = { compose };
