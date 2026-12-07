import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Bin, Item } from './types'

interface SKDB extends DBSchema {
  bins: { key: string; value: Bin; indexes: { code: string } }
  items: { key: string; value: Item; indexes: { binId: string } }
  meta: { key: string; value: unknown }
}

let dbp: Promise<IDBPDatabase<SKDB>> | null = null

export function db() {
  if (!dbp) {
    // Database name from before the rename. Keep it so saved data is still found.
    dbp = openDB<SKDB>('storage-kept', 1, {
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
