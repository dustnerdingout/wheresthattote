/**
 * Money links. Set these in Vercel (or .env.local), then redeploy:
 *   VITE_AMAZON_TAG  Amazon Associates tracking ID, like yourname-20
 *   VITE_TIP_URL     Buy Me a Coffee, Ko-fi, Stripe payment link, etc.
 */
const TAG = (import.meta.env.VITE_AMAZON_TAG || '').trim()
const TIP = (import.meta.env.VITE_TIP_URL || '').trim()

const amazon = (q: string) =>
  `https://www.amazon.com/s?k=${encodeURIComponent(q)}` + (TAG ? `&tag=${encodeURIComponent(TAG)}` : '')

export const hasAffiliate = TAG.length > 0
export const tipUrl = /^https:\/\//.test(TIP) ? TIP : ''

export const supplies = [
  { title: 'Avery 5163 sticker sheets', note: 'The 4 by 2 inch labels this page prints on', url: amazon('Avery 5163 shipping labels') },
  { title: 'Weatherproof label sheets', note: 'For the garage, shed or a storage unit', url: amazon('Avery weatherproof 4x2 labels') },
  { title: 'Label printers', note: '4 by 2 or 2 by 1 inch, no cutting', url: amazon('thermal label printer 4x2') },
  { title: 'Clear storage bins', note: 'See inside before you even scan', url: amazon('clear storage bins with lids') },
]
