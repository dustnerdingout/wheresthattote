/**
 * backup.ts: BACKUP, RESTORE AND SPREADSHEET EXPORT FILES.
 *
 * There's no server, so a backup is just a file the person keeps (iCloud Drive,
 * email, etc). Used by the "Your data" menu (components/DataSheet.tsx).
 *
 *   backupFile   everything as a .json file (the only format Restore can read)
 *   csvFile      a spreadsheet view for Excel, Numbers or Google Sheets (can't be restored)
 *   saveFile     hands any file to the phone's share sheet, or downloads it on a computer
 *   readBackup   opens a .json backup, checks it, and cleans every field
 *
 * ⚠️ If you add a field to Bin or Item (types.ts), add it in readBackup too, or
 * restoring a backup will silently drop it.
 */
import { normalizeCode, codeNumber } from './codes'
import { newId } from './ids'
import { sortByCode } from './store'
import { COLORS, TYPES, type Bin, type Item } from './types'

/** What a backup holds. lastCode keeps printed blank labels from being reused after a restore. */
export type Backup = { bins: Bin[]; items: Item[]; lastCode: number }

// Today as 2026-12-08, used in file names so backups sort by date.
const today = () => new Date().toISOString().slice(0, 10)

/** Builds the .json backup. The `app` field is how readBackup recognizes our files. */
export function backupFile(data: Backup): File {
  const json = JSON.stringify({ app: 'wheres-that-tote', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2)
  return new File([json], `Where's That Tote backup ${today()}.json`, { type: 'application/json' })
}

/** Spreadsheet friendly export. Cells that start like a formula are neutralized. */
export function csvFile(bins: Bin[], items: Item[]): File {
  const cell = (v: unknown) => {
    let s = String(v ?? '')
    // Safety: a cell starting with = + - or @ could run as a formula in Excel. A leading ' makes it plain text.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
    return '"' + s.replace(/"/g, '""') + '"'
  }
  const rows = [['Code', 'Storage', 'Kind', 'Location', 'Item', 'Qty', 'Note']]
  for (const b of [...bins].sort(sortByCode)) {
    const its = items.filter((i) => i.binId === b.id)
    if (!its.length) rows.push([b.code, b.name, b.type, b.location, '', '', ''])
    for (const i of its) rows.push([b.code, b.name, b.type, b.location, i.name, String(i.qty), i.note])
  }
  // The invisible first character (a "BOM") tells Excel the file is UTF-8, so accents show correctly.
  return new File(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], `Where's That Tote inventory ${today()}.csv`, { type: 'text/csv' })
}

/**
 * Save a file. On phones that support it, opens the share sheet (Save to Files,
 * AirDrop, email). Everywhere else, a normal download.
 * Returns false if the person cancelled the share sheet.
 */
export async function saveFile(file: File): Promise<boolean> {
  // "coarse pointer" means a finger, so a phone or tablet. Phones get the share sheet.
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return true
    } catch (e) {
      // AbortError = the person closed the share sheet. Any other error falls through to a download.
      if ((e as DOMException).name === 'AbortError') return false
    }
  }
  // Computers: make a temporary link to the file and "click" it to download.
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

// Cleaners for untrusted backup files: wrong types become safe defaults, long text gets cut.
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : Date.now())

/** Read and clean a backup file. Throws a friendly message if it isn't one. */
export async function readBackup(file: File): Promise<Backup> {
  let raw: unknown
  try {
    raw = JSON.parse(await file.text())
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
