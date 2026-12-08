/**
 * store.ts: THE BRAIN OF THE APP. All data lives here while the app runs.
 *
 * Big picture:
 *   1. On startup, load() reads every bin and item from the phone's database (db.ts)
 *      into memory (the `state` object below).
 *   2. Screens read that memory with useStore(). It's instant, no waiting on the database.
 *   3. Every change (createBin, addItem, ...) does two things, always in this order:
 *        a. set(...) updates memory, so the screen redraws immediately
 *        b. then writes the same change to the database, so it survives a reload
 *
 * Rule for new features: screens never touch the database directly. Add a function
 * here that follows the a then b pattern, and call it from the screen.
 *
 * If changes show on screen but vanish after a reload: step b failed or was skipped.
 * Look for a red error in the DevTools console.
 */
import { useSyncExternalStore } from 'react'
import { db } from './db'
import { newId } from './ids'
import { codeNumber, formatCode, normalizeCode } from './codes'
import { COLORS, type Bin, type Item } from './types'

/** Everything the app knows right now. Screens get this from useStore(). */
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

// The one copy of the data in memory. Starts empty with ready: false until load() finishes.
let state: State = { ready: false, error: null, bins: [], items: [], lastCode: 0, lastBackupAt: null, installDismissedAt: null, persisted: null }
const listeners = new Set<() => void>()

/** Change part of the state, then tell every screen to redraw. The ONLY way state changes. */
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

/**
 * For screens: `const { bins, items } = useStore()`. The screen redraws automatically
 * whenever set() runs. (useSyncExternalStore is React's tool for "subscribe to outside data".)
 */
export function useStore(): State {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

/** Read the state outside a screen (in plain functions). Does not redraw anything. */
export const getState = () => state

/**
 * Runs once at startup (from main.tsx). Reads everything from the database into memory.
 * If the browser blocks storage (some private browsing modes), it shows an error banner instead.
 */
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
    // Meta values could be missing or junk on an old device; treat anything non-numeric as "none".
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
    // Once someone has data, ask the browser not to auto-delete it.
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

// Saves one meta setting (to memory, then the database).
async function setMeta(key: 'lastBackupAt' | 'installDismissedAt', value: number) {
  set({ [key]: value } as Partial<State>)
  await (await db()).put('meta', value, key)
}

/** Called after a backup file is saved. Drives "Last backup: X ago" and the reminder. */
export const markBackedUp = () => setMeta('lastBackupAt', Date.now())
/** Called when someone taps "Not now" on the install card, so it stops showing for a while. */
export const dismissInstall = () => setMeta('installDismissedAt', Date.now())

/** Replace every bin and item on this device. Used by restore and its undo. */
export async function replaceAll(bins: Bin[], items: Item[], lastCode: number) {
  const d = await db()
  const tx = d.transaction(['bins', 'items', 'meta'], 'readwrite')
  await tx.objectStore('bins').clear()
  await tx.objectStore('items').clear()
  for (const b of bins) await tx.objectStore('bins').put(b)
  for (const i of items) await tx.objectStore('items').put(i)
  // Never let the code counter go backwards, or new bins could reuse codes on printed labels.
  const lc = Math.max(lastCode, state.lastCode)
  await tx.objectStore('meta').put(lc, 'lastCode')
  await tx.done
  set({ bins, items, lastCode: lc })
}

/* ---------- helpers ---------- */

/** Sort helper: WT-001, WT-002, WT-010 (by number, not alphabetically). */
export const sortByCode = (a: Bin, b: Bin) => codeNumber(a.code) - codeNumber(b.code)
/** Find a bin by its label code, or undefined if no bin has that code yet. */
export const binByCode = (code: string) => state.bins.find((b) => b.code === code)
/** A bin's items, oldest first (the order they were added). */
export const itemsIn = (items: Item[], binId: string) =>
  items.filter((i) => i.binId === binId).sort((a, b) => a.createdAt - b.createdAt)

// The biggest code number used so far, counting printed blank labels (lastCode) and real bins.
function highestCode() {
  return Math.max(state.lastCode, ...state.bins.map((b) => codeNumber(b.code)))
}

/** The code the next new bin will get, like "WT-005". */
export function nextCode() {
  return formatCode(highestCode() + 1)
}

// Remember that this code has been handed out, so it is never given to another bin.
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

/** Same as highestCode, for the labels page. */
export const highestCodeNumber = highestCode

/* ---------- bins ---------- */

/** The fields a person fills in on the New bin form. id, code and dates are added for them. */
export type BinInput = Pick<Bin, 'name' | 'type' | 'location' | 'color' | 'notes'>

/**
 * Makes a new bin. `code` is the next free code unless one is passed in (a scanned blank
 * label passes its own code). Throws if the code is taken, and the form shows that message.
 */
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

/** Saves edits to a bin (Edit details). Pass the whole bin with the changed fields. */
export async function updateBin(bin: Bin) {
  const next = { ...bin, updatedAt: Date.now() }
  set({ bins: state.bins.map((b) => (b.id === bin.id ? next : b)) })
  await (await db()).put('bins', next)
}

/** A deleted bin plus its items, kept so "Undo" can put them back. */
export type BinSnapshot = { bin: Bin; items: Item[] }

/** Deletes a bin AND all its items. Returns a snapshot for Undo. */
export async function deleteBin(id: string): Promise<BinSnapshot | null> {
  const bin = state.bins.find((b) => b.id === id)
  if (!bin) return null
  const items = state.items.filter((i) => i.binId === id)
  set({ bins: state.bins.filter((b) => b.id !== id), items: state.items.filter((i) => i.binId !== id) })
  const tx = (await db()).transaction(['bins', 'items'], 'readwrite')
  await Promise.all([tx.objectStore('bins').delete(id), ...items.map((i) => tx.objectStore('items').delete(i.id)), tx.done])
  return { bin, items }
}

/** Undo for deleteBin: puts the bin and its items back exactly as they were. */
export async function restoreBin(s: BinSnapshot) {
  set({ bins: [...state.bins, s.bin], items: [...state.items, ...s.items] })
  const tx = (await db()).transaction(['bins', 'items'], 'readwrite')
  await Promise.all([tx.objectStore('bins').put(s.bin), ...s.items.map((i) => tx.objectStore('items').put(i)), tx.done])
}

/* ---------- items ---------- */

/** Adds an item to a bin. Quantity is forced to at least 1. */
export async function addItem(binId: string, name: string, qty: number): Promise<Item> {
  const now = Date.now()
  const item: Item = { id: newId(), binId, name, qty: Math.max(1, qty), note: '', createdAt: now, updatedAt: now }
  set({ items: [...state.items, item] })
  await (await db()).add('items', item)
  return item
}

/** Saves item edits (name, note, qty, or a new binId when moving it). Qty is rounded and kept at 1 or more. */
export async function updateItem(item: Item) {
  const next = { ...item, qty: Math.max(1, Math.round(item.qty) || 1), updatedAt: Date.now() }
  set({ items: state.items.map((i) => (i.id === item.id ? next : i)) })
  await (await db()).put('items', next)
}

/** Deletes one item and returns it so Undo can restore it. */
export async function deleteItem(id: string): Promise<Item | null> {
  const item = state.items.find((i) => i.id === id)
  if (!item) return null
  set({ items: state.items.filter((i) => i.id !== id) })
  await (await db()).delete('items', id)
  return item
}

/** Undo for deleteItem. */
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
 * (no blank labels printed), the code counter rewinds to where it was before the samples:
 * WT-001 again for a new person, but never below blank labels printed earlier.
 */
export async function clearSample() {
  const gone = new Set(state.bins.filter(isSample).map((b) => b.id))
  if (!gone.size) return
  const sampleMax = Math.max(...state.bins.filter((b) => gone.has(b.id)).map((b) => codeNumber(b.code)))
  const bins = state.bins.filter((b) => !gone.has(b.id))
  const items = state.items.filter((i) => !gone.has(i.binId))
  // Samples always get the next codes in a row, so the code just before the first sample
  // is the highest one handed out before them (for example printed blanks WT-001 to WT-030).
  const sampleMin = Math.min(...state.bins.filter((b) => gone.has(b.id)).map((b) => codeNumber(b.code)))
  const keepMax = Math.max(sampleMin - 1, ...bins.map((b) => codeNumber(b.code)))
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

/** "Try it with sample bins": makes three example bins. To change the samples, edit the list below. */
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
