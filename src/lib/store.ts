import { useSyncExternalStore } from 'react'
import { db } from './db'
import { newId } from './ids'
import { codeNumber, formatCode, normalizeCode } from './codes'
import { COLORS, type Bin, type Item } from './types'

export type State = {
  ready: boolean
  error: string | null
  bins: Bin[]
  items: Item[]
  /** Highest code number ever handed out, so deleted or printed codes are not reused. */
  lastCode: number
  lastBackupAt: number | null
  installDismissedAt: number | null
  persisted: boolean | null
}

let state: State = { ready: false, error: null, bins: [], items: [], lastCode: 0, lastBackupAt: null, installDismissedAt: null, persisted: null }
const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

export const getState = () => state

export async function load() {
  try {
    const d = await db()
    const [rawBins, items, lastCode, lastBackupAt, installDismissedAt] = await Promise.all([
      d.getAll('bins'),
      d.getAll('items'),
      d.get('meta', 'lastCode'),
      d.get('meta', 'lastBackupAt'),
      d.get('meta', 'installDismissedAt'),
    ])
    const num = (v: unknown) => (typeof v === 'number' ? v : null)
    // Codes used to be SK-001. Rename any old ones to WT-001 once.
    const bins = rawBins.map((b) => (b.code.startsWith('SK-') ? { ...b, code: normalizeCode(b.code) ?? b.code } : b))
    const renamed = bins.filter((b, i) => b !== rawBins[i])
    if (renamed.length) {
      const tx = d.transaction('bins', 'readwrite')
      await Promise.all([...renamed.map((b) => tx.store.put(b)), tx.done])
    }
    set({
      ready: true, bins, items,
      lastCode: num(lastCode) ?? 0,
      lastBackupAt: num(lastBackupAt),
      installDismissedAt: num(installDismissedAt),
    })
    if (bins.length) protectStorage()
  } catch {
    set({ ready: true, error: "This browser won't let Where's That Tote save data. Private browsing can cause this." })
  }
}

/* ---------- device storage ---------- */

/** Ask the browser not to clear our data under storage pressure. Safe to call often. */
export async function protectStorage() {
  try {
    if (!navigator.storage?.persist) return set({ persisted: false })
    const already = await navigator.storage.persisted()
    set({ persisted: already || (await navigator.storage.persist()) })
  } catch {
    set({ persisted: false })
  }
}

async function setMeta(key: 'lastBackupAt' | 'installDismissedAt', value: number) {
  set({ [key]: value } as Partial<State>)
  await (await db()).put('meta', value, key)
}

export const markBackedUp = () => setMeta('lastBackupAt', Date.now())
export const dismissInstall = () => setMeta('installDismissedAt', Date.now())

/** Replace every bin and item on this device. Used by restore and its undo. */
export async function replaceAll(bins: Bin[], items: Item[], lastCode: number) {
  const d = await db()
  const tx = d.transaction(['bins', 'items', 'meta'], 'readwrite')
  await tx.objectStore('bins').clear()
  await tx.objectStore('items').clear()
  for (const b of bins) await tx.objectStore('bins').put(b)
  for (const i of items) await tx.objectStore('items').put(i)
  const lc = Math.max(lastCode, state.lastCode)
  await tx.objectStore('meta').put(lc, 'lastCode')
  await tx.done
  set({ bins, items, lastCode: lc })
}

/* ---------- helpers ---------- */

export const sortByCode = (a: Bin, b: Bin) => codeNumber(a.code) - codeNumber(b.code)
export const binByCode = (code: string) => state.bins.find((b) => b.code === code)
export const itemsIn = (items: Item[], binId: string) =>
  items.filter((i) => i.binId === binId).sort((a, b) => a.createdAt - b.createdAt)

function highestCode() {
  return Math.max(state.lastCode, ...state.bins.map((b) => codeNumber(b.code)))
}

export function nextCode() {
  return formatCode(highestCode() + 1)
}

async function bumpLastCode(code: string) {
  const n = codeNumber(code)
  if (n > state.lastCode) {
    set({ lastCode: n })
    await (await db()).put('meta', n, 'lastCode')
  }
}

/** Mark codes up to and including this number as handed out (blank labels printed). */
export async function reserveThrough(n: number) {
  await bumpLastCode(formatCode(n))
}

export const highestCodeNumber = highestCode

/* ---------- bins ---------- */

export type BinInput = Pick<Bin, 'name' | 'type' | 'location' | 'color' | 'notes'>

export async function createBin(input: BinInput, code = nextCode()): Promise<Bin> {
  if (binByCode(code)) throw new Error('That code is already in use.')
  const now = Date.now()
  const bin: Bin = { id: newId(), code, ...input, createdAt: now, updatedAt: now }
  set({ bins: [...state.bins, bin] })
  await (await db()).add('bins', bin)
  await bumpLastCode(code)
  if (state.persisted !== true) protectStorage()
  return bin
}

export async function updateBin(bin: Bin) {
  const next = { ...bin, updatedAt: Date.now() }
  set({ bins: state.bins.map((b) => (b.id === bin.id ? next : b)) })
  await (await db()).put('bins', next)
}

export type BinSnapshot = { bin: Bin; items: Item[] }

export async function deleteBin(id: string): Promise<BinSnapshot | null> {
  const bin = state.bins.find((b) => b.id === id)
  if (!bin) return null
  const items = state.items.filter((i) => i.binId === id)
  set({ bins: state.bins.filter((b) => b.id !== id), items: state.items.filter((i) => i.binId !== id) })
  const tx = (await db()).transaction(['bins', 'items'], 'readwrite')
  await Promise.all([tx.objectStore('bins').delete(id), ...items.map((i) => tx.objectStore('items').delete(i.id)), tx.done])
  return { bin, items }
}

export async function restoreBin(s: BinSnapshot) {
  set({ bins: [...state.bins, s.bin], items: [...state.items, ...s.items] })
  const tx = (await db()).transaction(['bins', 'items'], 'readwrite')
  await Promise.all([tx.objectStore('bins').put(s.bin), ...s.items.map((i) => tx.objectStore('items').put(i)), tx.done])
}

/* ---------- items ---------- */

export async function addItem(binId: string, name: string, qty: number): Promise<Item> {
  const now = Date.now()
  const item: Item = { id: newId(), binId, name, qty: Math.max(1, qty), note: '', createdAt: now, updatedAt: now }
  set({ items: [...state.items, item] })
  await (await db()).add('items', item)
  return item
}

export async function updateItem(item: Item) {
  const next = { ...item, qty: Math.max(1, Math.round(item.qty) || 1), updatedAt: Date.now() }
  set({ items: state.items.map((i) => (i.id === item.id ? next : i)) })
  await (await db()).put('items', next)
}

export async function deleteItem(id: string): Promise<Item | null> {
  const item = state.items.find((i) => i.id === id)
  if (!item) return null
  set({ items: state.items.filter((i) => i.id !== id) })
  await (await db()).delete('items', id)
  return item
}

export async function restoreItem(item: Item) {
  set({ items: [...state.items, item] })
  await (await db()).put('items', item)
}

/* ---------- sample data ---------- */

const SAMPLE_NOTE = 'Sample bin. Edit or delete it anytime.'
/** Sample bins the person hasn't edited (an edited note means they made it theirs). */
export const isSample = (b: Bin) => b.notes === SAMPLE_NOTE

/**
 * Removes the sample bins and their items. If no codes were handed out after the samples
 * (no blank labels printed), the code counter rewinds so the first real bin is WT-001 again.
 */
export async function clearSample() {
  const gone = new Set(state.bins.filter(isSample).map((b) => b.id))
  if (!gone.size) return
  const sampleMax = Math.max(...state.bins.filter((b) => gone.has(b.id)).map((b) => codeNumber(b.code)))
  const bins = state.bins.filter((b) => !gone.has(b.id))
  const items = state.items.filter((i) => !gone.has(i.binId))
  const keepMax = Math.max(0, ...bins.map((b) => codeNumber(b.code)))
  const lastCode = state.lastCode > sampleMax ? state.lastCode : keepMax
  const tx = (await db()).transaction(['bins', 'items', 'meta'], 'readwrite')
  await Promise.all([
    ...[...gone].map((id) => tx.objectStore('bins').delete(id)),
    ...state.items.filter((i) => gone.has(i.binId)).map((i) => tx.objectStore('items').delete(i.id)),
    tx.objectStore('meta').put(lastCode, 'lastCode'),
    tx.done,
  ])
  set({ bins, items, lastCode })
}

export async function loadSample() {
  const note = SAMPLE_NOTE
  const sample: [string, string, string, string, [string, number][]][] = [
    ['Holiday decor', 'Tote', 'Garage', COLORS[1], [['String lights', 6], ['Tree topper star', 1], ['Extension cords', 3], ['Wreath hooks', 4]]],
    ['Car care', 'Bin', 'Garage', COLORS[0], [['Jumper cables', 1], ['Microfiber towels', 12], ['Tire inflator', 1], ['Spare fuses', 1]]],
    ['Camping kitchen', 'Tote', 'Attic', COLORS[3], [['Propane stove', 1], ['Cast iron skillet', 1], ['Headlamps', 3], ['Collapsible water jug', 1]]],
  ]
  for (const [name, type, location, color, items] of sample) {
    const bin = await createBin({ name, type, location, color, notes: note })
    for (const [n, q] of items) await addItem(bin.id, n, q)
  }
}
