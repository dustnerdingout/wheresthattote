/**
 * theme.ts: the app's colors, sizes and fonts. Same values as the website (CLAUDE.md > Design).
 * Change a color here and every screen updates. Keep text at 4.5:1 contrast.
 *
 * Light only for now (app.json sets userInterfaceStyle "light"). Dark mode comes with the menu.
 */
import { Platform } from 'react-native'

export const C = {
  bg: '#FFFFFF',
  fill: '#F5F4F1',
  line: '#E8E6E1',
  lineSoft: '#F0EEEA',
  lineStrong: '#CFCBC3',
  ink: '#202020',
  mute: '#6B6964',
  accent: '#BD4301',
  accentPress: '#963500',
  onAccent: '#FFFFFF',
  accentSoft: '#FCEADF',
  onAccentSoft: '#8F3200',
  danger: '#B2403A',
  mark: '#FFD9C2',
  scanner: '#2A2926',
}

/** 8 for buttons and inputs, 12 for sheet tops. */
export const R = 8

/** The phone's own monospace font, used only for codes like WT-004. */
export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' })
