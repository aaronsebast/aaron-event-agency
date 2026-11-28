/**
 * AARON AI Event Production Agency: Google Sheet ledger + email bridge.
 *
 * Paste this into Extensions > Apps Script inside your ledger spreadsheet, then:
 *   1) change TOKEN below to your own long random word (the same value goes into the SHEET_TOKEN secret on GitHub)
 *   2) choose the function "setup" in the toolbar and press Run (allow the permissions it asks for)
 *   3) Deploy > New deployment > type "Web app", Execute as: Me, Who has access: Anyone > Deploy
 *   4) copy the Web app URL (ends with /exec) into the SHEET_WEBHOOK_URL secret on GitHub
 *
 * The agency (running on GitHub every morning) calls this web app to:
 *   - append ledger rows  [Timestamp | Agent Name | Task Performed | Output Status]
 *   - email the Event Producer's morning brief and keep a copy in the Briefs tab
 */

// ---- settings ------------------------------------------------------------------------------
const TOKEN = 'CHANGE-ME-to-a-long-random-secret';   // same value as the SHEET_TOKEN secret
const EMAIL_TO = '';                                  // empty = the Google account that owns this sheet; or 'a@x.com,b@y.com'
const AGENCY = 'AARON AI Event Production Agency';
const SEND_HTML = false;                              // true = designed HTML email (Gmail may hold it back for a new sender)
// --------------------------------------------------------------------------------------------

const LEDGER = 'Ledger';
const BRIEFS = 'Briefs';
const SUMMARY = 'Dashboard';
const HEADERS = ['Timestamp', 'Agent Name', 'Task Performed', 'Output Status'];
const BRIEF_HEADERS = ['Date', 'Subject', 'Brief', 'Emailed to', 'Sent at'];

function recipient_() {
  return EMAIL_TO || Session.getEffectiveUser().getEmail();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headers && sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#1A1613').setFontColor('#E6CC92');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Run this once from the editor. It builds the Ledger, Briefs and Dashboard tabs. */
function setup() {
  const ledger = sheet_(LEDGER, HEADERS);
  ledger.setColumnWidth(1, 160); ledger.setColumnWidth(2, 220); ledger.setColumnWidth(3, 520); ledger.setColumnWidth(4, 230);
  const rule = (text, colour) => SpreadsheetApp.newConditionalFormatRule()
      .whenTextStartsWith(text).setBackground(colour).setRanges([ledger.getRange('D2:D')]).build();
  ledger.setConditionalFormatRules([
    rule('Completed - needs review', '#FFF4CC'), rule('Redo', '#FBE0DB'), rule('Completed', '#DFF3E8'),
    rule('Sent', '#DFF3E8'), rule('Failed', '#FBE0DB'), rule('Not sent', '#ECEFF1')]);

  const briefs = sheet_(BRIEFS, BRIEF_HEADERS);
  briefs.setColumnWidth(2, 320); briefs.setColumnWidth(3, 600);

  const dash = sheet_(SUMMARY);
  dash.clear();
  dash.getRange('A1').setValue(AGENCY + ': dashboard').setFontSize(16).setFontWeight('bold');
  dash.getRange('A3:B3').setValues([['Total tasks logged', '=COUNTA(Ledger!A2:A)']]);
  dash.getRange('A4:B4').setValues([['Completed', '=COUNTIF(Ledger!D2:D,"Completed*")-COUNTIF(Ledger!D2:D,"Completed - needs review*")']]);
  dash.getRange('A5:B5').setValues([['Needs review', '=COUNTIF(Ledger!D2:D,"Completed - needs review*")+COUNTIF(Ledger!D2:D,"Redo*")']]);
  dash.getRange('A6:B6').setValues([['Failed', '=COUNTIF(Ledger!D2:D,"Failed*")']]);
  dash.getRange('A7:B7').setValues([['Briefs emailed', '=COUNTA(Briefs!A2:A)']]);
  dash.getRange('A8:B8').setValues([['Last activity', '=IFERROR(INDEX(Ledger!A:A,COUNTA(Ledger!A:A)),"")']]);
  dash.getRange('A10').setValue('Tasks per agent').setFontWeight('bold');
  dash.getRange('A11').setFormula('=IFERROR(QUERY(Ledger!A2:D,"select B, count(A) where B is not null group by B label count(A) \'\'",0),"No rows yet")');
  dash.setColumnWidth(1, 260);
  Logger.log('Setup done. Briefs will be emailed to ' + recipient_());
}

/** Optional: run this from the editor to check that email works. */
function sendTestEmail() {
  MailApp.sendEmail(recipient_(), AGENCY + ': test email', 'If you can read this, the bridge can send the daily brief.');
  Logger.log('Test email sent to ' + recipient_() + '. Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/** Web app entry point used by the agency on GitHub. */
function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'body is not JSON' });
  }
  if (TOKEN.indexOf('CHANGE-ME') === 0) return json_({ ok: false, error: 'TOKEN is still CHANGE-ME in Code.gs' });
  if (!body || body.token !== TOKEN) return json_({ ok: false, error: 'wrong token: SHEET_TOKEN on GitHub must match TOKEN in Code.gs' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === 'ping') {
      return json_({ ok: true, sheet: SpreadsheetApp.getActiveSpreadsheet().getName(), to: recipient_() });
    }
    if (body.action === 'log') {
      const rows = (body.rows || []).filter(r => Array.isArray(r) && r.length === 4).map(r => r.map(String));
      if (!rows.length) return json_({ ok: false, error: 'no valid rows' });
      const sh = sheet_(LEDGER, HEADERS);
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, 4).setNumberFormat('@').setValues(rows);
      return json_({ ok: true, added: rows.length });
    }
    if (body.action === 'brief') {
      const to = recipient_();
      const subject = String(body.subject || AGENCY + ' brief');
      if (SEND_HTML) MailApp.sendEmail({ to: to, subject: subject, htmlBody: String(body.html || ''), body: String(body.text || '') });
      else MailApp.sendEmail(to, subject, String(body.text || ''));   // plain text: the most reliable way into Gmail
      sheet_(BRIEFS, BRIEF_HEADERS)
          .appendRow([String(body.date || ''), String(body.subject || ''), String(body.text || '').slice(0, 45000), to, new Date()]);
      return json_({ ok: true, to: to });
    }
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app URL in a browser shows this, so you can check the deployment is live. */
function doGet() {
  return json_({ ok: true, service: AGENCY + ' ledger bridge', hint: 'The agency POSTs JSON here with your token.' });
}
