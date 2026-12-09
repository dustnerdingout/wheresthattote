/**
 * shared/backup.ts: the backup and spreadsheet file formats, used by the website AND the phone app.
 * Because both use this one file, a backup made on the website restores in the app, and the other way.
 *
 *   backupJson   everything as JSON text (the only format Restore can read)
 *   csvText      a spreadsheet view for Excel, Numbers or Google Sheets (can't be restored)
 *   parseBackup  reads backup text, checks it, and cleans every field
 *
 * Plain logic only: no files, no window, no phone APIs. The website and app each turn
 * this text into a real file their own way (src/lib/backup.ts, mobile/src/lib/backup.ts).
 *
 * ⚠️ If you add a field to Bin or Item (types.ts), add it in parseBackup too, or
 * restoring a backup will silently drop it.
 */
import { codeNumber, normalizeCode } from './codes'
import { COLORS, TYPES, type Bin, type Item } from './types'

/** What a backup holds. lastCode keeps printed blank labels from being reused after a restore. */
export type Backup = { bins: Bin[]; items: Item[]; lastCode: number }

// Today as 2026-12-08, used in file names so backups sort by date.
const today = () => new Date().toISOString().slice(0, 10)
export const backupName = () => `Where's That Tote backup ${today()}.json`
export const csvName = () => `Where's That Tote inventory ${today()}.csv`

/** The backup text. The `app` field is how parseBackup recognizes our files. */
export const backupJson = (data: Backup) =>
  JSON.stringify({ app: 'wheres-that-tote', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2)

/** Spreadsheet text. Cells that start like a formula are neutralized. */
export function csvText(bins: Bin[], items: Item[]) {
  const cell = (v: unknown) => {
    let s = String(v ?? '')
    // Safety: a cell starting with = + - or @ could run as a formula in Excel. A leading ' makes it plain text.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
    return '"' + s.replace(/"/g, '""') + '"'
  }
  const rows = [['Code', 'Storage', 'Kind', 'Location', 'Item', 'Qty', 'Note']]
  for (const b of [...bins].sort((x, y) => codeNumber(x.code) - codeNumber(y.code))) {
    const its = items.filter((i) => i.binId === b.id)
    if (!its.length) rows.push([b.code, b.name, b.type, b.location, '', '', ''])
    for (const i of its) rows.push([b.code, b.name, b.type, b.location, i.name, String(i.qty), i.note])
  }
  // The invisible first character (a "BOM") tells Excel the file is UTF-8, so accents show correctly.
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

// Cleaners for untrusted backup files: wrong types become safe defaults, long text gets cut.
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : Date.now())

/** Read and clean backup text. newId makes fresh ids. Throws a friendly message if it isn't a backup. */
export function parseBackup(text: string, newId: () => string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error("That file isn't a Where's That Tote backup.")
  }
  const r = raw as { app?: string; bins?: unknown; items?: unknown; lastCode?: unknown }
  // 'storage-kept' backups were made before the rename.
  if (!r || (r.app !== 'wheres-that-tote' && r.app !== 'storage-kept') || !Array.isArray(r.bins) || !Array.isArray(r.items))
    throw new Error("That file isn't a Where's That Tote backup.")

  const bins: Bin[] = []
  // Every bin gets a fresh id. idMap remembers old id to new id so items stay in the right bin.
  const idMap = new Map<string, string>()
  const seenCodes = new Set<string>()
  for (const x of r.bins as Record<string, unknown>[]) {
    const code = normalizeCode(str(x?.code, 12))
    const name = str(x?.name, 60).trim()
    // Skip bins with no valid code, no name, or a duplicate code.
    if (!code || !name || seenCodes.has(code)) continue
    seenCodes.add(code)
    const id = newId()
    idMap.set(str(x.id, 64), id)
    bins.push({
      id, code, name,
      type: TYPES.includes(str(x.type, 20)) ? str(x.type, 20) : 'Bin',
      location: str(x.location, 60).trim(),
      color: COLORS.includes(str(x.color, 9)) ? str(x.color, 9) : COLORS[0],
      notes: str(x.notes, 400).trim(),
      createdAt: num(x.createdAt), updatedAt: num(x.updatedAt),
    })
  }
  const items: Item[] = []
  for (const x of r.items as Record<string, unknown>[]) {
    const binId = idMap.get(str(x?.binId, 64))
    const name = str(x?.name, 80).trim()
    // Skip items whose bin wasn't in the file, or that have no name.
    if (!binId || !name) continue
    items.push({
      id: newId(), binId, name,
      qty: Math.max(1, Math.round(Number(x.qty)) || 1),
      note: str(x.note, 120).trim(),
      createdAt: num(x.createdAt), updatedAt: num(x.updatedAt),
    })
  }
  const lastCode = Math.max(typeof r.lastCode === 'number' ? r.lastCode : 0, ...bins.map((b) => codeNumber(b.code)))
  return { bins, items, lastCode }
}
