/**
 * shared/types.ts: THE SHAPE OF YOUR DATA. Used by the website and the phone app.
 *
 * TypeScript uses these to catch mistakes before the app runs. If you add a
 * field (say, a photo), add it here first; TypeScript will then point at every
 * place that needs updating (run `npx tsc -b` to see the list).
 *
 * Careful: saved data on people's phones already has the old shape. A new field
 * will be missing on old bins, so code must handle it being undefined.
 */

/** One storage spot: a bin, tote, shelf, drawer and so on. */
export type Bin = {
  id: string        // permanent internal ID (from ids.ts), never shown
  code: string      // the label code people see and scan, like "WT-004". Unique.
  name: string      // "Holiday decor"
  type: string      // one of TYPES below
  location: string  // free text, like "Garage". Home groups bins by this.
  color: string     // one of COLORS below, the dot next to the name
  notes: string     // free text. Sample bins are recognized by their exact note (see store.ts).
  createdAt: number // timestamps in milliseconds (Date.now())
  updatedAt: number
}

/** One thing inside a bin. */
export type Item = {
  id: string
  binId: string     // which bin it's in (the bin's id, not its code)
  name: string
  qty: number       // always a whole number, 1 or more
  note: string
  createdAt: number
  updatedAt: number
}

/** Choices in the "Kind" dropdown. Safe to add more; old bins keep their value. */
export const TYPES = ['Bin', 'Tote', 'Box', 'Shelf', 'Drawer', 'Cabinet', 'Closet', 'Other']
/** The color dots. Changing a value here does not recolor existing bins (they store the hex). */
export const COLORS = ['#C9A24A', '#C0805F', '#6A86A8', '#6F9A82', '#9A7AA0', '#8A857C']
