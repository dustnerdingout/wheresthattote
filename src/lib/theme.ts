/**
 * theme.ts: LIGHT AND DARK MODE.
 *
 * How it works: we set data-theme="dark" (or "light") on the <html> tag. In
 * index.css, the dark colors live under :root[data-theme=dark], so flipping that
 * one attribute recolors the whole app.
 *
 * The choice is saved in localStorage under "wt-theme" ('light', 'dark' or 'auto').
 * Light is the default. A tiny script in index.html applies dark mode BEFORE the
 * page draws, so dark mode users never see a white flash. If you change the key
 * name here, change it in index.html too.
 */
import { useEffect, useState } from 'react'

export type ThemePref = 'light' | 'dark' | 'auto'
const KEY = 'wt-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)') // the phone's own setting

/** The saved choice. Anything unexpected (or nothing saved) counts as Light. */
export function getPref(): ThemePref {
  const v = localStorage.getItem(KEY)
  return v === 'dark' || v === 'auto' ? v : 'light'
}

/** Puts data-theme on <html> and keeps the browser bar color in step. */
export function applyTheme(pref = getPref()) {
  const dark = pref === 'dark' || (pref === 'auto' && media().matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1E1D1B' : '#FFFFFF')
}

/** Call once at startup: follows the phone's setting live when the pref is "auto". */
export function watchTheme() {
  applyTheme()
  media().addEventListener('change', () => getPref() === 'auto' && applyTheme())
}

/** For the Appearance switch in the menu: returns [current choice, function to change it]. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(getPref)
  useEffect(() => {
    localStorage.setItem(KEY, pref) // remember it on this device
    applyTheme(pref)
  }, [pref])
  return [pref, setPref] as const
}
