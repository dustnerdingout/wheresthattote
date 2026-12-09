/**
 * Money links. Set these in Vercel (or .env.local), then redeploy:
 *   VITE_AMAZON_TAG  Amazon Associates tracking ID, like yourname-20
 *   VITE_TIP_URL     Buy Me a Coffee, Ko-fi, Stripe payment link, etc.
 *   VITE_WAITLIST_URL  the Google Apps Script web app link for the "Get the app" waitlist
 *                      (setup: tools/waitlist/README.md). Empty = the waitlist stays hidden.
 */
// Both read once when the site is built. Changing them in Vercel needs a Redeploy to take effect.
const TAG = (import.meta.env.VITE_AMAZON_TAG || '').trim()
const TIP = (import.meta.env.VITE_TIP_URL || '').trim()
const WAITLIST = (import.meta.env.VITE_WAITLIST_URL || '').trim()

// An Amazon search link for q, with your tag added so purchases earn commission.
const amazon = (q: string) =>
  `https://www.amazon.com/s?k=${encodeURIComponent(q)}` + (TAG ? `&tag=${encodeURIComponent(TAG)}` : '')

/** True when a tag is set. The labels page only shows the Amazon disclosure line when this is true. */
export const hasAffiliate = TAG.length > 0
/** The tip link, but only if it starts with https:// (otherwise empty, and the tip row hides). */
export const tipUrl = /^https:\/\//.test(TIP) ? TIP : ''
/** The waitlist link, only if it's a Google Apps Script web app. Empty hides every "Get the app" link. */
export const waitlistUrl = /^https:\/\/script\.google\.com\//.test(WAITLIST) ? WAITLIST : ''

/** The "Need supplies?" list on the labels page (components/Supplies.tsx). Add or edit rows here. */
export const supplies = [
  { title: 'Avery 5163 sticker sheets', note: 'The 4 by 2 inch labels this page prints on', url: amazon('Avery 5163 shipping labels') },
  { title: 'Weatherproof label sheets', note: 'For the garage, shed or a storage unit', url: amazon('Avery weatherproof 4x2 labels') },
  { title: 'Label printers', note: '4 by 2 or 2 by 1 inch, no cutting', url: amazon('thermal label printer 4x2') },
  { title: 'Clear storage bins', note: 'See inside before you even scan', url: amazon('clear storage bins with lids') },
]
