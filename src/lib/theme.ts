import { useEffect, useState } from 'react'

export type ThemePref = 'light' | 'dark' | 'auto'
const KEY = 'wt-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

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

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(getPref)
  useEffect(() => {
    localStorage.setItem(KEY, pref)
    applyTheme(pref)
  }, [pref])
  return [pref, setPref] as const
}
