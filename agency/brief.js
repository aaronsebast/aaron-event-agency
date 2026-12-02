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

  // Email in the website's "Afterglow" look: dark card, aurora colours, an animated header (GIF works in
  // Gmail, Outlook and Apple Mail) and a pulsing live dot where the mail app supports CSS animation.
  const BASE = "https://aaronsebast.github.io/aaron-event-agency/";
  const C = { bg: "#07070C", card: "#11111B", line: "#24243A", ink: "#F5F4FB", ink2: "#CFCDE0", muted: "#A3A0BA", pink: "#FF5CC8", violet: "#8B7DFF", cyan: "#3FE6E0", lime: "#B6F36A" };
  const F = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const S = {
    h4: `font-family:${F};font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;margin:26px 0 10px`,
    li: `margin:7px 0;font-size:15px;line-height:1.55;color:${C.ink2}`,
  };
  const heads = [["How today's findings connect", C.cyan], ["What needs doing", C.pink], ["Risks I'm watching", C.lime], ["Held back for your review", C.violet]];
  const head = (t, c) => `<div style="${S.h4};color:${c}"><span style="display:inline-block;width:18px;height:2px;background:${c};vertical-align:middle;margin-right:8px"></span>${t}</div>`;
  const list = (items, c) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${items.map(i => `<tr><td width="18" valign="top" style="padding-top:13px"><div style="width:6px;height:6px;border-radius:3px;background:${c}"></div></td><td style="${S.li}">${i}</td></tr>`).join("")}</table>`;
  const numCols = [C.pink, C.violet, C.cyan, C.lime];
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light">
<style>@keyframes aaronpulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.7)}}@keyframes aaronrise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.aaron-live{animation:aaronpulse 1.6s ease-in-out infinite}.aaron-rise{animation:aaronrise .9s ease-out both}a{color:${C.cyan}}</style></head>
<body style="margin:0;padding:0;background:${C.bg}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${C.bg}" style="background:${C.bg};padding:24px 10px;font-family:${F}"><tr><td align="center">
  <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:${C.card};border:1px solid ${C.line};border-radius:20px;overflow:hidden">
    <tr><td style="line-height:0;background:linear-gradient(100deg,${C.pink},${C.violet} 38%,${C.cyan} 72%,${C.lime})" bgcolor="${C.violet}"><img src="${BASE}assets/mail/aurora.gif" width="600" height="120" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
    <tr><td style="padding:26px 30px 6px">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td width="38" height="38" align="center" bgcolor="${C.violet}" style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,${C.pink},${C.violet},${C.cyan});color:#0A0A12;font-weight:800;font-size:18px">A</td>
        <td style="padding-left:12px"><div style="color:${C.ink};font-size:17px;font-weight:800;letter-spacing:2px">AARON</div><div style="color:${C.muted};font-size:11px;letter-spacing:.3px">AI event production · Riga</div></td>
        <td style="padding-left:16px"><span class="aaron-live" style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${C.lime}"></span><span style="color:${C.muted};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;padding-left:6px">${esc(dayName)}</span></td>
      </tr></table>
    </td></tr>
    <tr><td class="aaron-rise" style="padding:18px 30px 4px">
      <div style="color:${C.muted};font-size:14px;margin:0 0 8px">Good morning Aaron,</div>
      <div style="color:${C.ink};font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-.4px;margin:0 0 20px">${esc(pm ? pm.headline : "The Producer's review failed today, so here are the raw numbers only.")}</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
        ${nums.map(([v, l], i) => `<td width="25%" style="padding:0 4px 0 ${i ? 4 : 0}px"><div style="background:#171725;border:1px solid ${C.line};border-radius:14px;padding:14px 10px;text-align:center"><div style="color:${numCols[i]};font-size:22px;font-weight:800;letter-spacing:-.5px;font-variant-numeric:tabular-nums">${esc(v)}</div><div style="color:${C.muted};font-size:10px;letter-spacing:1.4px;text-transform:uppercase;margin-top:4px">${esc(l)}</div></div></td>`).join("")}
      </tr></table>
    </td></tr>
    <tr><td style="padding:4px 30px 28px">
      ${pm ? `${head(...heads[0])}${list((pm.links || []).map(esc), C.cyan)}
      ${head(...heads[1])}${list((pm.next_actions || []).map(a => `<b style="color:${C.ink}">${esc(a.due)}</b> · ${esc(a.action)} <span style="color:${C.muted}">(${esc(a.owner)})</span>`), C.pink)}
      ${head(...heads[2])}${list((pm.risks || []).map(esc), C.lime)}` : ""}
      ${flagged.length ? `${head(...heads[3])}${list(flagged.map(f => `<b style="color:${C.ink}">${esc(f.agent)}</b>: ${esc(noteFor(f))}`), C.violet)}` : ""}
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:28px"><tr>
        ${dashboardUrl ? `<td style="padding-right:10px"><a href="${esc(dashboardUrl)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:linear-gradient(100deg,${C.pink},${C.violet},${C.cyan});background-color:${C.violet};color:#0A0A12;font-weight:700;font-size:14px;text-decoration:none">Open the dashboard →</a></td>` : ""}
        ${sheetUrl ? `<td><a href="${esc(sheetUrl)}" style="display:inline-block;padding:12px 20px;border-radius:999px;border:1px solid ${C.line};color:${C.ink};font-weight:600;font-size:14px;text-decoration:none">Open the ledger</a></td>` : ""}
      </tr></table>
      <div style="color:${C.ink2};font-size:14px;margin-top:26px">With care,<br><b style="color:${C.ink}">Your Event Producer</b></div>
    </td></tr>
  </table>
  <div style="color:#6E6B86;font-size:11px;margin-top:14px;font-family:${F}">Sent automatically by the AARON agency · ${esc(E.name)} is a fictional example event</div>
</td></tr></table></body></html>`;
  return { subject, html, text };
}

module.exports = { compose };
