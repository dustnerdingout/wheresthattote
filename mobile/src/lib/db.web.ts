/**
 * db.web.ts: a simple stand in for db.ts when the app is previewed in a web browser
 * (`npx expo start --web`). Expo picks this file on web and db.ts on phones automatically.
 * Saves to localStorage. Only for previews and tests, never shipped to the stores.
 */
import type { Bin, Item } from '../../../shared/types'

const KEY = 'wt-mobile-preview'
type Data = { bins: Bin[]; items: Item[]; lastCode: number; lastBackupAt: number | null }
const read = (): Data => JSON.parse(localStorage.getItem(KEY) || 'null') ?? { bins: [], items: [], lastCode: 0, lastBackupAt: null }
const write = (d: Data) => localStorage.setItem(KEY, JSON.stringify(d))

export async function loadAll() {
  return read()
}

export async function putBin(b: Bin) {
  const d = read()
  write({ ...d, bins: [...d.bins.filter((x) => x.id !== b.id), b] })
}

export async function putItem(i: Item) {
  const d = read()
  write({ ...d, items: [...d.items.filter((x) => x.id !== i.id), i] })
}

export async function remove(binIds: string[], itemIds: string[]) {
  const d = read()
  write({
    ...d,
    bins: d.bins.filter((b) => !binIds.includes(b.id)),
    items: d.items.filter((i) => !binIds.includes(i.binId) && !itemIds.includes(i.id)),
  })
}

export async function setMeta(key: string, value: string | number) {
  if (key === 'lastCode' || key === 'lastBackupAt') write({ ...read(), [key]: Number(value) })
}

export async function replaceAll(bins: Bin[], items: Item[], lastCode: number) {
  write({ ...read(), bins, items, lastCode })
}
