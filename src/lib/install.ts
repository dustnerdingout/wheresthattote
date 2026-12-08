/**
 * install.ts: "ADD TO HOME SCREEN" DETECTION.
 *
 * Why it matters: iPhone can wipe a website's saved data after about 7 days
 * without a visit, but not for apps added to the home screen. So we nudge people
 * to install.
 *
 * Two very different paths:
 *   Android and desktop Chrome: the browser fires a "beforeinstallprompt" event.
 *     We save it, and our Install button replays it for a one tap install.
 *   iPhone: Apple offers no button for websites. We can only show the steps
 *     (Share, then Add to Home Screen). See components/InstallSteps.tsx.
 */
import { useSyncExternalStore } from 'react'

// The browser's install event (not in TypeScript's built-in types, so we describe it).
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: PromptEvent | null = null // the saved install event, if the browser offered one
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l()) // tells screens to redraw

/** Call once at startup so the Android/desktop install prompt isn't missed. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // stop the browser's own mini banner; we show our own button
    deferred = e as PromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    emit()
  })
}

/** True when running as an installed app (opened from the home screen icon). */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true // older iPhones

/** True on iPhone and iPad (new iPads pretend to be a Mac, hence the touch check). */
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

/**
 * For screens: tells you which install option to show.
 * kind is 'installed' | 'prompt' (one tap install) | 'ios' (show steps) | 'none'
 */
export function useInstall() {
  // Redraws the screen when the browser offers (or withdraws) the install prompt.
  const canPrompt = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => !!deferred)
  const kind = isStandalone() ? 'installed' : canPrompt ? 'prompt' : isIOS() ? 'ios' : 'none'
  async function install() {
    if (!deferred) return false
    await deferred.prompt() // shows the browser's real install dialog
    const { outcome } = await deferred.userChoice
    deferred = null // the event can only be used once
    emit()
    return outcome === 'accepted'
  }
  return { kind, install } as const
}
