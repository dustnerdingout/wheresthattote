/**
 * DataSheet: the "Your data" menu (the menu icon on Home).
 * Shows: storage protection, install, backup, restore, CSV export, tip jar, contact, Appearance.
 *
 * It swaps what it shows using two flags instead of opening new sheets:
 *   pending = a backup file was picked, so ask "Restore this backup?"
 *   steps   = show the iPhone install steps
 *
 * If this breaks:
 *   Restore says the file is bad: the checks are in readBackup() in lib/backup.ts.
 *   Tip row missing: VITE_TIP_URL isn't set (see lib/links.ts), then redeploy.
 *   "Not protected yet": the browser refused persistent storage; installing the app usually fixes it.
 */
import { useRef, useState } from 'react'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import { InstallSteps } from './InstallSteps'
import { useToast } from './Toast'
import { backupFile, csvFile, readBackup, saveFile, type Backup } from '../lib/backup'
import { useInstall } from '../lib/install'
import { markBackedUp, replaceAll, useStore } from '../lib/store'
import { ago } from '../lib/time'
import { tipUrl, waitlistUrl } from '../lib/links'
import { Link } from 'react-router-dom'
import { contactHref } from '../lib/contact'
import { useTheme, type ThemePref } from '../lib/theme'

// The three Appearance buttons: [saved value, words on the button].
const THEMES: [ThemePref, string][] = [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match phone']]

export function DataSheet({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [theme, setTheme] = useTheme()
  const { kind, install } = useInstall()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [steps, setSteps] = useState(false)
  const hasData = s.bins.length > 0

  // Save a JSON backup file, then remember when (that clears the backup reminder).
  async function backup() {
    const ok = await saveFile(backupFile({ bins: s.bins, items: s.items, lastCode: s.lastCode }))
    if (ok) { await markBackedUp(); toast('Backup saved') }
  }

  // A file was chosen: read and check it, then ask before replacing anything.
  async function pick(f: File | undefined) {
    if (!f) return
    try { setPending(await readBackup(f)) } catch (e) { toast((e as Error).message) }
    if (file.current) file.current.value = ''
  }

  // Keep a copy of the current data first, so the toast's Undo can put it back.
  async function restore() {
    const next = pending!
    const old = { bins: s.bins, items: s.items, lastCode: s.lastCode }
    setPending(null)
    await replaceAll(next.bins, next.items, next.lastCode)
    onClose()
    toast(`Restored ${next.bins.length} ${next.bins.length === 1 ? 'bin' : 'bins'}`, () => replaceAll(old.bins, old.items, old.lastCode))
  }

  if (pending)
    return (
      <Sheet title="Restore this backup?" onClose={() => setPending(null)}>
        <p className="muted">It has {pending.bins.length} {pending.bins.length === 1 ? 'bin' : 'bins'} and {pending.items.length} {pending.items.length === 1 ? 'item' : 'items'}. It will replace everything on this device{hasData ? `, including your ${s.bins.length} current ${s.bins.length === 1 ? 'bin' : 'bins'}` : ''}.</p>
        <div className="actions spaced">
          <button className="btn" onClick={() => setPending(null)}>Cancel</button>
          <button className="btn primary" onClick={restore}>Replace and restore</button>
        </div>
      </Sheet>
    )

  if (steps)
    return (
      <Sheet title="Add to your home screen" onClose={() => setSteps(false)}>
        <InstallSteps />
        <div className="actions spaced"><button className="btn primary" onClick={() => setSteps(false)}>Got it</button></div>
      </Sheet>
    )

  return (
    <Sheet title="Your data" onClose={onClose}>
      <p className="muted small-gap">Everything is saved on this device only. Nothing is sent to us.</p>

      <div className="list menu">
        <div className="menu-row">
          <span className="menu-icon"><Icon name="shield" /></span>
          <span className="row-main">
            <b>{kind === 'installed' && s.persisted ? 'Protected' : s.persisted ? 'Protected by the browser' : 'Not protected yet'}</b>
            <small>{kind === 'installed' ? 'Installed on this device' : 'Install the app so the browser keeps your data'}</small>
          </span>
        </div>
        {kind === 'prompt' && (
          <button className="menu-row" onClick={install}>
            <span className="menu-icon"><Icon name="phone" /></span>
            <span className="row-main"><b>Install app</b><small>Opens in one tap, works offline</small></span>
          </button>
        )}
        {kind === 'ios' && (
          <button className="menu-row" onClick={() => setSteps(true)}>
            <span className="menu-icon"><Icon name="phone" /></span>
            <span className="row-main"><b>Add to home screen</b><small>Keeps iPhone from clearing your data</small></span>
          </button>
        )}
      </div>

      <div className="list menu">
        <button className="menu-row" onClick={backup} disabled={!hasData}>
          <span className="menu-icon"><Icon name="download" /></span>
          <span className="row-main"><b>Back up now</b><small>Last backup: {ago(s.lastBackupAt)}</small></span>
        </button>
        <button className="menu-row" onClick={() => file.current?.click()}>
          <span className="menu-icon"><Icon name="upload" /></span>
          <span className="row-main"><b>Restore from backup</b><small>Move to a new phone, or undo a mistake</small></span>
        </button>
        <button className="menu-row" onClick={() => saveFile(csvFile(s.bins, s.items))} disabled={!hasData}>
          <span className="menu-icon"><Icon name="table" /></span>
          <span className="row-main"><b>Export to spreadsheet</b><small>CSV for Excel, Numbers or Google Sheets</small></span>
        </button>
      </div>
      {tipUrl && (
        <div className="list menu">
          <a className="menu-row" href={tipUrl} target="_blank" rel="noopener noreferrer">
            <span className="menu-icon"><Icon name="heart" /></span>
            <span className="row-main"><b>Support Where's That Tote</b><small>It's free with no ads. A tip keeps it that way.</small></span>
          </a>
        </div>
      )}
      <div className="list menu">
        {waitlistUrl && (
          <Link className="menu-row" to="/get-the-app?from=menu" onClick={onClose}>
            <span className="menu-icon"><Icon name="phone" /></span>
            <span className="row-main"><b>Get the phone app</b><small>Coming to iPhone and Android</small></span>
          </Link>
        )}
        <a className="menu-row" href={contactHref}>
          <span className="menu-icon"><Icon name="mail" /></span>
          <span className="row-main"><b>Contact us</b><small>Feature broken? Feature request? Or just want to say hi? Email us.</small></span>
        </a>
        <Link className="menu-row" to="/privacy" onClick={onClose}>
          <span className="menu-icon"><Icon name="shield" /></span>
          <span className="row-main"><b>Privacy policy</b><small>Your bins never leave your device</small></span>
        </Link>
      </div>
      <fieldset className="appearance">
        <legend>Appearance</legend>
        <div className="segmented" role="radiogroup" aria-label="Appearance">
          {THEMES.map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={theme === v} onClick={() => setTheme(v)}>{label}</button>
          ))}
        </div>
      </fieldset>
      {/* Hidden file picker. "Restore from backup" clicks it for you. */}
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </Sheet>
  )
}
