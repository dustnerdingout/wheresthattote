/**
 * shared/time.ts: friendly time words ("3 days ago") and the "time to back up" rule.
 */

/** Turns a timestamp into words for "Last backup: 3 days ago". null means never. */
export function ago(t: number | null): string {
  if (!t) return 'never'
  const s = (Date.now() - t) / 1000 // seconds since then
  if (s < 90) return 'just now'
  const m = s / 60, h = m / 60, d = h / 24, w = d / 7
  if (m < 60) return `${Math.round(m)} minutes ago`
  if (h < 24) return `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'} ago`
  if (d < 14) return `${Math.round(d)} ${Math.round(d) === 1 ? 'day' : 'days'} ago`
  if (w < 9) return `${Math.round(w)} weeks ago`
  return `${Math.round(d / 30)} months ago`
}

const DAY = 86_400_000 // one day in milliseconds

/**
 * Nudge when there's real data that has never been backed up, or that changed since an old backup.
 * To change how pushy the reminder is, change the 2 (days before first nudge) or 14 (days between).
 *   firstAt       when the oldest bin was made
 *   lastChangeAt  the most recent edit to any bin or item
 */
export function backupDue(lastBackupAt: number | null, firstAt: number | null, lastChangeAt: number | null) {
  if (!firstAt || !lastChangeAt) return false // no data, nothing to back up
  if (!lastBackupAt) return Date.now() - firstAt > 2 * DAY
  return lastChangeAt > lastBackupAt && Date.now() - lastBackupAt > 14 * DAY
}
