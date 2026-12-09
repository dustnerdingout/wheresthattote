/**
 * store.ts: THE APP'S BRAIN. Same job and same rules as src/lib/store.ts on the website.
 *
 * 1. On launch, load() reads everything from the phone's database into memory (`state`).
 * 2. Screens read it with useStore() and redraw whenever it changes.
 * 3. Every action (createBin, addItem...) updates memory first, so the screen is instant,
 *    then saves to the database (db.ts).
 *
 * Rule for new features: screens call functions here, never db.ts directly.
 */
import { useSyncExternalStore } from 'react'
import { randomUUID } from 'expo-crypto'
import { codeNumber, formatCode } from '../../../shared/codes'
import { COLORS, type Bin, type Item } from '../../../shared/types'
import * as db from './db'

type State = { ready: boolean; error: string; bins: Bin[]; items: Item[]; lastCode: number; lastBackupAt: number | null }

let state: State = { ready: false, error: '', bins: [], items: [], lastCode: 0, lastBackupAt: null }
const listeners = new Set<() => void>()

// Change state and tell every screen to redraw.
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

/** Hook for screens: `const { bins, items } = useStore()`. */
export function useStore() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => state,
  )
}

/** Called once by src/app/_layout.tsx when the app opens. */
export async function load() {
  try {
    const d = await db.loadAll()
    set({ ...d, ready: true })
  } catch (e) {
    set({ ready: true, error: 'Couldn’t open your saved bins. ' + String((e as Error).message ?? e) })
  }
}

/* ---------- codes ---------- */

export const sortByCode = (a: Bin, b: Bin) => codeNumber(a.code) - codeNumber(b.code)
export const binByCode = (code: string) => state.bins.find((b) => b.code === code)
/** A bin's items, oldest first. */
export const itemsIn = (items: Item[], binId: string) =>
  items.filter((i) => i.binId === binId).sort((a, b) => a.createdAt - b.createdAt)

// The highest code ever handed out, counting printed blank labels.
const highestCode = () => Math.max(state.lastCode, ...state.bins.map((b) => codeNumber(b.code)))

/** The code the next new bin will get, like "WT-005". */
export const nextCode = () => formatCode(highestCode() + 1)

async function bumpLastCode(code: string) {
  const n = codeNumber(code)
  if (n > state.lastCode) {
    set({ lastCode: n })
    await db.setMeta('lastCode', n)
  }
}

/** Printing blank labels hands out their codes, so the next new bin skips them. */
export async function reserveThrough(n: number) {
  await bumpLastCode(formatCode(n))
}

/** The highest code handed out so far (bins or printed labels). The labels screen starts after it. */
export const highestCodeNumber = highestCode

/* ---------- bins ---------- */

export type BinInput = Pick<Bin, 'name' | 'type' | 'location' | 'color' | 'notes'>

/** Makes a bin with the next free code, or with a scanned blank label's code. */
export async function createBin(input: BinInput, code = nextCode()): Promise<Bin> {
  if (binByCode(code)) throw new Error('That code is already in use.')
  const now = Date.now()
  const bin: Bin = { id: randomUUID(), code, ...input, createdAt: now, updatedAt: now }
  set({ bins: [...state.bins, bin] })
  await db.putBin(bin)
  await bumpLastCode(code)
  return bin
}

export async function updateBin(bin: Bin) {
  const next = { ...bin, updatedAt: Date.now() }
  set({ bins: state.bins.map((b) => (b.id === bin.id ? next : b)) })
  await db.putBin(next)
}

export type BinSnapshot = { bin: Bin; items: Item[] }

/** Deletes a bin and its items. Returns a copy so Undo can put them back. */
export async function deleteBin(id: string): Promise<BinSnapshot | null> {
  const bin = state.bins.find((b) => b.id === id)
  if (!bin) return null
  const items = state.items.filter((i) => i.binId === id)
  set({ bins: state.bins.filter((b) => b.id !== id), items: state.items.filter((i) => i.binId !== id) })
  await db.remove([id], [])
  return { bin, items }
}

export async function restoreBin(s: BinSnapshot) {
  set({ bins: [...state.bins, s.bin], items: [...state.items, ...s.items] })
  await db.putBin(s.bin)
  for (const i of s.items) await db.putItem(i)
}

/* ---------- items ---------- */

export async function addItem(binId: string, name: string, qty: number): Promise<Item> {
  const now = Date.now()
  const item: Item = { id: randomUUID(), binId, name, qty: Math.max(1, qty), note: '', createdAt: now, updatedAt: now }
  set({ items: [...state.items, item] })
  await db.putItem(item)
  return item
}

/** Saves item edits, including a new binId when moving it. Qty stays 1 or more. */
export async function updateItem(item: Item) {
  const next = { ...item, qty: Math.max(1, Math.round(item.qty) || 1), updatedAt: Date.now() }
  set({ items: state.items.map((i) => (i.id === item.id ? next : i)) })
  await db.putItem(next)
}

export async function deleteItem(id: string): Promise<Item | null> {
  const item = state.items.find((i) => i.id === id)
  if (!item) return null
  set({ items: state.items.filter((i) => i.id !== id) })
  await db.remove([], [id])
  return item
}

export async function restoreItem(item: Item) {
  set({ items: [...state.items, item] })
  await db.putItem(item)
}

/* ---------- backup and restore ---------- */

/** Remember when the last backup was made. Clears the backup reminder on Home. */
export async function markBackedUp() {
  const now = Date.now()
  set({ lastBackupAt: now })
  await db.setMeta('lastBackupAt', now)
}

/** Restore: replaces every bin and item with a backup's. The menu keeps the old data for Undo. */
export async function replaceAll(bins: Bin[], items: Item[], lastCode: number) {
  set({ bins, items, lastCode })
  await db.replaceAll(bins, items, lastCode)
}

/* ---------- sample data ---------- */

const SAMPLE_NOTE = 'Sample bin. Edit or delete it anytime.'
export const isSample = (b: Bin) => b.notes === SAMPLE_NOTE

/** Removes sample bins. Rewinds codes to just before the samples, never below printed labels. */
export async function clearSample() {
  const gone = state.bins.filter(isSample)
  if (!gone.length) return
  const nums = gone.map((b) => codeNumber(b.code))
  const bins = state.bins.filter((b) => !isSample(b))
  const keep = Math.max(Math.min(...nums) - 1, ...bins.map((b) => codeNumber(b.code)))
  const lastCode = state.lastCode > Math.max(...nums) ? state.lastCode : keep
  set({ bins, items: state.items.filter((i) => !gone.some((b) => b.id === i.binId)), lastCode })
  await db.remove(gone.map((b) => b.id), [])
  await db.setMeta('lastCode', lastCode)
}

/** "Try it with sample bins": three example bins. Edit the list to change them. */
export async function loadSample() {
  const sample: [string, string, string, string, [string, number][]][] = [
    ['Holiday decor', 'Tote', 'Garage', COLORS[1], [['String lights', 6], ['Tree topper star', 1], ['Extension cords', 3], ['Wreath hooks', 4]]],
    ['Car care', 'Bin', 'Garage', COLORS[0], [['Jumper cables', 1], ['Microfiber towels', 12], ['Tire inflator', 1], ['Spare fuses', 1]]],
    ['Camping kitchen', 'Tote', 'Attic', COLORS[3], [['Propane stove', 1], ['Cast iron skillet', 1], ['Headlamps', 3], ['Collapsible water jug', 1]]],
  ]
  for (const [name, type, location, color, items] of sample) {
    const bin = await createBin({ name, type, location, color, notes: SAMPLE_NOTE })
    for (const [n, q] of items) await addItem(bin.id, n, q)
  }
}
