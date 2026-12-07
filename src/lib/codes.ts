export const formatCode = (n: number) => 'WT-' + String(n).padStart(3, '0')

/**
 * Bin codes look like WT-001. Users may type "4", "wt4" or "WT-004".
 * Old "SK-004" codes (from before the rename) are read as WT-004.
 */
export function normalizeCode(input: string): string | null {
  const m = input.trim().toUpperCase().match(/^(?:WT|SK)?[\s-]*0*(\d{1,6})$/)
  if (!m) return null
  const n = parseInt(m[1], 10)
  if (!n) return null
  return formatCode(n)
}

export function codeNumber(code: string): number {
  const m = code.match(/^(?:WT|SK)-(\d+)$/)
  return m ? parseInt(m[1], 10) : 0
}

export const APP_URL = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/+$/, '')

export const binUrl = (code: string) => `${APP_URL}/b/${code}`

/**
 * Turn scanned QR text into a bin code. Accepts our own label URLs (any host,
 * so labels keep working if the domain changes) or a bare code. Never returns
 * a URL, so a scanned QR can't send the user somewhere else.
 */
export function codeFromScan(text: string): string | null {
  const t = text.trim()
  try {
    const u = new URL(t)
    const m = u.pathname.match(/\/b\/([^/]+)\/?$/)
    return m ? normalizeCode(decodeURIComponent(m[1])) : null
  } catch {
    return normalizeCode(t)
  }
}
