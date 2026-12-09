/**
 * Label rules shared by the website's Labels page and the phone app's labels screen.
 * Pure TypeScript: no window, no React, no PDF library (that's in labelPdf.ts).
 */
import type { Bin } from './types'

/** One label: its code, plus the bin when that code already belongs to one (then it prints the name). */
export type LabelData = { code: string; bin?: Bin }
/** Label printer sizes, in inches. */
export type LabelSize = '4x2' | '2x1'

/** Avery 5163 has 10 labels per sheet: 2 across, 5 down, each 4 x 2 inches. */
export const PER_SHEET = 10

/**
 * Code boxes work like an ATM amount: always 3 digits, new digits push in from the right.
 * Type 1 -> 001, then 5 -> 015. Leading zeros are dropped first, so 0015 can't happen.
 * Returns '' when there's no number yet (the box then shows its gray 000 placeholder).
 */
export const padCode = (raw: string) => {
  const n = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6)
  return n ? n.padStart(3, '0') : ''
}

/** Split a list into groups of n: chunk([1,2,3], 2) -> [[1,2],[3]]. */
export const chunk = <T,>(a: T[], n: number) =>
  Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

/**
 * Letter paper pages. startAt is the first empty spot (1 to 10) on a partly used sticker sheet,
 * so the first page holds fewer labels. Returns the pages and how many spots the first one skips.
 */
export function sheetPages(labels: LabelData[], startAt: number) {
  const skip = startAt - 1
  const first = PER_SHEET - skip
  const pages = labels.length ? [labels.slice(0, first), ...chunk(labels.slice(first), PER_SHEET)] : []
  return { pages, skip }
}

/** "WT-001 to WT-010", or one code, or a list for picked codes. Used in the "Printed ..." message. */
export function rangeText(codes: string[], numbers: number[], picked: boolean, format: (n: number) => string) {
  if (picked) return codes.join(', ')
  const first = Math.min(...numbers), last = Math.max(...numbers)
  return first === last ? format(first) : `${format(first)} to ${format(last)}`
}

/* ---------- "Need supplies?" Amazon links ---------- */

// An Amazon search link for q. With a tag (your Amazon Associates ID), purchases earn commission.
const amazon = (q: string, tag: string) =>
  `https://www.amazon.com/s?k=${encodeURIComponent(q)}` + (tag ? `&tag=${encodeURIComponent(tag)}` : '')

/** The "Need supplies?" list on the labels page (website and app). Add or edit rows here. */
export const supplies = (tag: string) => [
  { title: 'Avery 5163 sticker sheets', note: 'The 4 by 2 inch labels this page prints on', url: amazon('Avery 5163 shipping labels', tag) },
  { title: 'Weatherproof label sheets', note: 'For the garage, shed or a storage unit', url: amazon('Avery weatherproof 4x2 labels', tag) },
  { title: 'Label printers', note: '4 by 2 or 2 by 1 inch, no cutting', url: amazon('thermal label printer 4x2', tag) },
  { title: 'Clear storage bins', note: 'See inside before you even scan', url: amazon('clear storage bins with lids', tag) },
]

/** Shown under the links, only when a tag is set (Amazon requires it). */
export const AFFILIATE_NOTE = "As an Amazon Associate, Where's That Tote earns from qualifying purchases. It doesn't cost you anything extra."
