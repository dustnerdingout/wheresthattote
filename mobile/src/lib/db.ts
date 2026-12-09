/**
 * db.ts: saves bins and items on the phone, in a SQLite database (a small file only this app can read).
 * Same three parts as the website: bins, items, and meta (settings like lastCode).
 *
 * Only store.ts calls this. Screens never touch the database directly.
 * db.web.ts is the stand in used when previewing the app in a web browser.
 *
 * If saving breaks: open the app from a fresh install (deleting the app deletes its data!)
 * and watch the Metro terminal for a red SQLite error naming the table.
 */
import * as SQLite from 'expo-sqlite'
import type { Bin, Item } from '../../../shared/types'

const db = SQLite.openDatabaseSync('wheresthattote.db')

// Make the tables the first time the app runs. "IF NOT EXISTS" makes this safe every launch.
db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS bins (
    id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, type TEXT NOT NULL,
    location TEXT NOT NULL, color TEXT NOT NULL, notes TEXT NOT NULL,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY, bin_id TEXT NOT NULL, name TEXT NOT NULL, qty INTEGER NOT NULL,
    note TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`)

// Database rows use snake_case names; the app uses camelCase. These two convert.
type BinRow = { id: string; code: string; name: string; type: string; location: string; color: string; notes: string; created_at: number; updated_at: number }
type ItemRow = { id: string; bin_id: string; name: string; qty: number; note: string; created_at: number; updated_at: number }
const toBin = (r: BinRow): Bin => ({ id: r.id, code: r.code, name: r.name, type: r.type, location: r.location, color: r.color, notes: r.notes, createdAt: r.created_at, updatedAt: r.updated_at })
const toItem = (r: ItemRow): Item => ({ id: r.id, binId: r.bin_id, name: r.name, qty: r.qty, note: r.note, createdAt: r.created_at, updatedAt: r.updated_at })

/** Reads everything once when the app opens. */
export async function loadAll() {
  const bins = (await db.getAllAsync<BinRow>('SELECT * FROM bins')).map(toBin)
  const items = (await db.getAllAsync<ItemRow>('SELECT * FROM items')).map(toItem)
  const meta = Object.fromEntries((await db.getAllAsync<{ key: string; value: string }>('SELECT * FROM meta')).map((m) => [m.key, m.value]))
  return { bins, items, lastCode: Number(meta.lastCode) || 0, lastBackupAt: Number(meta.lastBackupAt) || null }
}

/** Adds or replaces a bin. */
export async function putBin(b: Bin) {
  await db.runAsync(
    'INSERT OR REPLACE INTO bins (id, code, name, type, location, color, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    b.id, b.code, b.name, b.type, b.location, b.color, b.notes, b.createdAt, b.updatedAt,
  )
}

/** Adds or replaces an item. */
export async function putItem(i: Item) {
  await db.runAsync(
    'INSERT OR REPLACE INTO items (id, bin_id, name, qty, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    i.id, i.binId, i.name, i.qty, i.note, i.createdAt, i.updatedAt,
  )
}

/** Deletes bins (and every item in them) plus loose items, all at once. */
export async function remove(binIds: string[], itemIds: string[]) {
  await db.withTransactionAsync(async () => {
    for (const id of binIds) {
      await db.runAsync('DELETE FROM items WHERE bin_id = ?', id)
      await db.runAsync('DELETE FROM bins WHERE id = ?', id)
    }
    for (const id of itemIds) await db.runAsync('DELETE FROM items WHERE id = ?', id)
  })
}

/** Saves one setting, like lastCode. */
export async function setMeta(key: string, value: string | number) {
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, String(value))
}

/** Restore: swaps EVERYTHING for the backup's bins and items, all or nothing. */
export async function replaceAll(bins: Bin[], items: Item[], lastCode: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM items')
    await db.runAsync('DELETE FROM bins')
    for (const b of bins) await putBin(b)
    for (const i of items) await putItem(i)
    await setMeta('lastCode', lastCode)
  })
}
