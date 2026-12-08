/*
 * HomeNudge: the single reminder card near the top of Home.
 * Order: install card (snoozed a week by "Not now"), then backup reminder.
 * The backup rule itself lives in backupDue() in lib/time.ts.
 * If a card never shows: there must be at least one bin, and on iPhone it only offers
 * install when opened in Safari (not already installed).
 */
import { useState } from 'react'
import { Icon } from './Icon'
import { Sheet } from './Sheet'
import { InstallSteps } from './InstallSteps'
import { useToast } from './Toast'
import { backupFile, saveFile } from '../lib/backup'
import { useInstall } from '../lib/install'
import { dismissInstall, markBackedUp, useStore } from '../lib/store'
import { ago, backupDue } from '../lib/time'

const WEEK = 7 * 86_400_000

/** One gentle card at a time on Home: install first, then backup. */
export function HomeNudge() {
  const s = useStore()
  const { kind, install } = useInstall()
  const toast = useToast()
  const [steps, setSteps] = useState(false)

  if (!s.ready || !s.bins.length) return null

  const installSnoozed = s.installDismissedAt && Date.now() - s.installDismissedAt < WEEK
  if ((kind === 'prompt' || kind === 'ios') && !installSnoozed)
    return (
      <div className="nudge">
        <span className="menu-icon"><Icon name="phone" /></span>
        <div className="nudge-body">
          <b>Install Where's That Tote</b>
          <p>{kind === 'ios'
            ? 'iPhone can clear saved data from sites you haven’t opened in a while. Adding it to your home screen keeps your bins safe.'
            : 'Opens in one tap, works offline, and keeps your bins safe on this device.'}</p>
          <div className="nudge-actions">
            <button className="btn primary" onClick={() => (kind === 'ios' ? setSteps(true) : install())}>{kind === 'ios' ? 'Show me how' : 'Install'}</button>
            <button className="btn ghost" onClick={dismissInstall}>Not now</button>
          </div>
        </div>
        {steps && (
          <Sheet title="Add to your home screen" onClose={() => setSteps(false)}>
            <InstallSteps />
            <div className="actions spaced"><button className="btn primary" onClick={() => setSteps(false)}>Got it</button></div>
          </Sheet>
        )}
      </div>
    )

  // When the first bin was made and when anything last changed. backupDue() uses both.
  const firstAt = Math.min(...s.bins.map((b) => b.createdAt))
  const lastChangeAt = Math.max(...s.bins.map((b) => b.updatedAt), ...s.items.map((i) => i.updatedAt))
  if (backupDue(s.lastBackupAt, firstAt, lastChangeAt))
    return (
      <div className="nudge">
        <span className="menu-icon"><Icon name="download" /></span>
        <div className="nudge-body">
          <b>{s.lastBackupAt ? `Last backup ${ago(s.lastBackupAt)}` : 'Back up your bins'}</b>
          <p>Your list lives only on this device. A backup file lets you restore it on a new phone.</p>
          <div className="nudge-actions">
            <button className="btn primary" onClick={async () => {
              if (await saveFile(backupFile({ bins: s.bins, items: s.items, lastCode: s.lastCode }))) { await markBackedUp(); toast('Backup saved') }
            }}>Back up now</button>
          </div>
        </div>
      </div>
    )
  return null
}
