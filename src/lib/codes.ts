/**
 * codes.ts: EVERYTHING ABOUT BIN CODES (WT-004) AND LABEL LINKS.
 *
 * A label's QR code holds a link like https://www.wheresthattote.com/b/WT-004.
 * Scanning it with the phone camera opens that link; scanning in the app reads
 * the code out of it.
 *
 * If labels open the wrong website: VITE_APP_URL is wrong in Vercel. It must be
 * exactly https://www.wheresthattote.com, then redeploy. Labels already printed
 * with a wrong address have to be reprinted.
 */

/** 4 becomes "WT-004". Codes past 999 just get longer ("WT-1000"). */
export const formatCode = (n: number) => 'WT-' + String(n).padStart(3, '0')

/**
 * Bin codes look like WT-001. Users may type "4", "wt4" or "WT-004".
 * Old "SK-004" codes (from before the rename) are read as WT-004.
 * Returns null for anything that isn't a code (the screen then says "not one of our labels").
 */
export function normalizeCode(input: string): string | null {
  // The pattern: optional WT or SK, optional spaces or dash, leading zeros, then 1 to 6 digits.
  const m = input.trim().toUpperCase().match(/^(?:WT|SK)?[\s-]*0*(\d{1,6})$/)
  if (!m) return null
  const n = parseInt(m[1], 10)
  if (!n) return null // "WT-000" is not a real code
  return formatCode(n)
}

/** "WT-004" becomes 4. Used to sort bins and to find the next free code. Returns 0 if not a code. */
export function codeNumber(code: string): number {
  const m = code.match(/^(?:WT|SK)-(\d+)$/)
  return m ? parseInt(m[1], 10) : 0
}

/**
 * The website address printed into every QR code. Comes from the VITE_APP_URL
 * setting (Vercel, or a .env file on your Mac). If it's missing, it uses whatever
 * address the app is running on, which is why labels printed while testing on
 * localhost point at localhost. The .replace strips a trailing slash.
 */
export const APP_URL = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/+$/, '')

/** The full link stored in a label's QR code. */
export const binUrl = (code: string) => `${APP_URL}/b/${code}`

/**
 * Turn scanned QR text into a bin code. Accepts our own label URLs (any host,
 * so labels keep working if the domain changes) or a bare code. Never returns
 * a URL, so a scanned QR can't send the user somewhere else.
 */
export function codeFromScan(text: string): string | null {
  const t = text.trim()
  try {
    const u = new URL(t) // throws if the text isn't a link, which sends us to catch below
    const m = u.pathname.match(/\/b\/([^/]+)\/?$/)
    return m ? normalizeCode(decodeURIComponent(m[1])) : null
  } catch {
    return normalizeCode(t) // not a link: maybe someone made a QR of just "WT-004"
  }
}
