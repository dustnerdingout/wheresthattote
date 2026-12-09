/**
 * codes.ts (website): the website's label link, plus the shared code rules.
 * The rules themselves (WT-004 formatting, reading scans) live in shared/codes.ts,
 * which the phone app uses too.
 *
 * If labels open the wrong website: VITE_APP_URL is wrong in Vercel. It must be
 * exactly https://www.wheresthattote.com, then redeploy. Labels already printed
 * with a wrong address have to be reprinted.
 */
import { labelUrl } from '../../shared/codes'

export { codeFromScan, codeNumber, formatCode, normalizeCode } from '../../shared/codes'

/**
 * The website address printed into every QR code. Comes from the VITE_APP_URL
 * setting (Vercel, or a .env file on your Mac). If it's missing, it uses whatever
 * address the app is running on, which is why labels printed while testing on
 * localhost point at localhost. The .replace strips a trailing slash.
 */
export const APP_URL = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/+$/, '')

/** The full link stored in a label's QR code. */
export const binUrl = (code: string) => labelUrl(code, APP_URL)

