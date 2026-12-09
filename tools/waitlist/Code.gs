/**
 * Where's That Tote: app waitlist.
 * Paste this into a Google Sheet's Apps Script (Extensions > Apps Script), then deploy
 * as a web app. Setup steps: tools/waitlist/README.md.
 *
 * The website sends: email, platform (iPhone or Android), source (which page), website (a hidden
 * trap field; real people leave it empty, spam bots fill it in).
 * Each signup becomes one row: Date, Email, Platform, Source. Repeats are skipped.
 */
const SHEET_NAME = 'Waitlist'

function doPost(e) {
  const p = (e && e.parameter) || {}
  const email = String(p.email || '').trim().toLowerCase().slice(0, 200)
  const platform = ['iPhone', 'Android'].indexOf(p.platform) >= 0 ? p.platform : ''
  const source = String(p.source || '').slice(0, 40)

  // Spam bot filled the hidden field: pretend it worked, save nothing.
  if (p.website) return reply({ ok: true })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ ok: false, error: 'bad-email' })

  // Lock so two signups at the same moment can't both write.
  const lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    const sheet = getSheet()
    const last = sheet.getLastRow()
    const emails = last > 1 ? sheet.getRange(2, 2, last - 1, 1).getValues().map(function (r) { return r[0] }) : []
    if (emails.indexOf(email) >= 0) return reply({ ok: true, already: true })
    // A leading ' stops Sheets from treating text like =formula as a formula.
    sheet.appendRow([new Date(), "'" + email, platform, "'" + source])
    return reply({ ok: true })
  } finally {
    lock.releaseLock()
  }
}

// Opening the web app link in a browser shows this, so you can check it's live.
function doGet() {
  return reply({ ok: true, waitlist: 'running' })
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet()
  let sheet = ss.getSheetByName(SHEET_NAME)
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME)
    sheet.appendRow(['Date', 'Email', 'Platform', 'Source'])
    sheet.setFrozenRows(1)
  }
  return sheet
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
