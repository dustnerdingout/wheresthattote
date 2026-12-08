/**
 * db.ts: OPENS THE DATABASE ON THE PHONE (IndexedDB).
 *
 * IndexedDB is a small database built into every browser. Data stays on that
 * one device and browser; nothing is sent to a server. We use the `idb` library
 * because raw IndexedDB is clunky.
 *
 * Three "stores" (think spreadsheet tabs):
 *   bins   one row per bin, looked up by id; also indexed by code (codes must be unique)
 *   items  one row per item, indexed by binId so we can find a bin's items
 *   meta   loose settings: lastCode, lastBackupAt, installDismissedAt
 *
 * ⚠️ NEVER rename 'storage-kept' or everyone's saved data "disappears" (it's still
 * there, the app just looks in a new, empty database).
 * ⚠️ To add a store or index later: bump the version number (1 to 2) and add the new
 * store inside upgrade(), only if it doesn't exist yet. Changing upgrade() without
 * bumping the version does nothing on phones that already have the app.
 *
 * To see the data: DevTools > Application > IndexedDB > storage-kept.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Bin, Item } from './types'

// Describes the three stores so TypeScript knows what goes in each.
interface SKDB extends DBSchema {
  bins: { key: string; value: Bin; indexes: { code: string } }
  items: { key: string; value: Item; indexes: { binId: string } }
  meta: { key: string; value: unknown }
}

// The open database, shared by the whole app. Opened once, on first use.
let dbp: Promise<IDBPDatabase<SKDB>> | null = null

export function db() {
  if (!dbp) {
    // Database name from before the rename. Keep it so saved data is still found.
    dbp = openDB<SKDB>('storage-kept', 1, {
      // Runs only the very first time on a device (or when the version number goes up).
      upgrade(d) {
        const bins = d.createObjectStore('bins', { keyPath: 'id' })
        bins.createIndex('code', 'code', { unique: true })
        const items = d.createObjectStore('items', { keyPath: 'id' })
        items.createIndex('binId', 'binId')
        d.createObjectStore('meta')
      },
    })
  }
  return dbp
}
