/**
 * backup.ts (website): turns the shared backup and spreadsheet text into files, and saves them.
 * The formats themselves live in shared/backup.ts, which the phone app uses too.
 *
 *   backupFile   everything as a .json file (the only format Restore can read)
 *   csvFile      a spreadsheet view for Excel, Numbers or Google Sheets (can't be restored)
 *   saveFile     hands any file to the phone's share sheet, or downloads it on a computer
 *   readBackup   opens a .json backup, checks it, and cleans every field
 */
import { backupJson, backupName, csvName, csvText, parseBackup, type Backup } from '../../shared/backup'
import { newId } from './ids'
import type { Bin, Item } from './types'

export type { Backup }

/** Builds the .json backup file. */
export const backupFile = (data: Backup): File => new File([backupJson(data)], backupName(), { type: 'application/json' })

/** Spreadsheet friendly export. */
export const csvFile = (bins: Bin[], items: Item[]): File => new File([csvText(bins, items)], csvName(), { type: 'text/csv' })

export async function saveFile(file: File): Promise<boolean> {
  // "coarse pointer" means a finger, so a phone or tablet. Phones get the share sheet.
  const coarse = window.matchMedia('(pointer: coarse)').matches
  if (coarse && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return true
    } catch (e) {
      // AbortError = the person closed the share sheet. Any other error falls through to a download.
      if ((e as DOMException).name === 'AbortError') return false
    }
  }
  // Computers: make a temporary link to the file and "click" it to download.
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

/** Read and clean a backup file. Throws a friendly message if it isn't one. */
export async function readBackup(file: File): Promise<Backup> {
  return parseBackup(await file.text(), newId)
}
