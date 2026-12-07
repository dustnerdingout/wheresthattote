import { normalizeCode, codeNumber } from './codes'
import { newId } from './ids'
import { sortByCode } from './store'
import { COLORS, TYPES, type Bin, type Item } from './types'

export type Backup = { bins: Bin[]; items: Item[]; lastCode: number }

const today = () => new Date().toISOString().slice(0, 10)

export function backupFile(data: Backup): File {
  const json = JSON.stringify({ app: 'wheres-that-tote', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2)
  return new File([json], `Where's That Tote backup ${today()}.json`, { type: 'application/json' })
}

/** Spreadsheet friendly export. Cells that start like a formula are neutralized. */
export function csvFile(bins: Bin[], items: Item[]): File {
  const cell = (v: unknown) => {
    let s = String(v ?? '')
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
    return '"' + s.replace(/"/g, '""') + '"'
  }
  const rows = [['Code', 'Storage', 'Kind', 'Location', 'Item', 'Qty', 'Note']]
  for (const b of [...bins].sort(sortByCode)) {
    const its = items.filter((i) => i.binId === b.id)
    if (!its.length) rows.push([b.code, b.name, b.type, b.location, '', '', ''])
    for (const i of its) rows.push([b.code, b.name, b.type, b.location, i.name, String(i.qty), i.note])
  }
  return new File(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], `Where's That Tote inventory ${today()}.csv`, { type: 'text/csv' })
}

/**
 * Save a file. On phones that support it, opens the share sheet (Save to Files,
 * AirDrop, email). Everywhere else, a normal download.
 * Returns false if the person cancelled the share sheet.
 */
export async function saveFile(file: File): Promise<boolean> {
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return true
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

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
  const idMap = new Map<string, string>()
  const seenCodes = new Set<string>()
  for (const x of r.bins as Record<string, unknown>[]) {
    const code = normalizeCode(str(x?.code, 12))
    const name = str(x?.name, 60).trim()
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
