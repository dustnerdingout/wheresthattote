/*
 * GetAppPage ( /get-the-app ): the phone app waitlist.
 * Sends the email and phone type to a Google Sheet through an Apps Script web app
 * (VITE_WAITLIST_URL, setup in tools/waitlist/README.md). Nothing else is ever sent.
 *
 * If signups fail: open the VITE_WAITLIST_URL link in a browser. It should say "running".
 * If it doesn't, redeploy the script with "Who has access: Anyone".
 */
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { waitlistUrl } from '../lib/links'

// Remembered on this device so Home can say "You're on the list" instead of asking again.
const JOINED = 'wt-waitlist'
export const hasJoined = () => {
  try { return !!localStorage.getItem(JOINED) } catch { return false }
}

type Status = 'idle' | 'sending' | 'done' | 'error' | 'bad-email'

export function GetAppPage() {
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [platform, setPlatform] = useState<'iPhone' | 'Android'>(/Android/i.test(navigator.userAgent) ? 'Android' : 'iPhone')
  const [trap, setTrap] = useState('') // hidden field only spam bots fill in
  const [status, setStatus] = useState<Status>(hasJoined() ? 'done' : 'idle')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!waitlistUrl || status === 'sending') return
    setStatus('sending')
    try {
      // A plain form post (no custom headers) so the browser doesn't need extra permission checks.
      const res = await fetch(waitlistUrl, {
        method: 'POST',
        body: new URLSearchParams({ email: email.trim(), platform, source: params.get('from') || 'page', website: trap }),
      })
      const out = (await res.json()) as { ok: boolean; error?: string }
      if (!out.ok) return setStatus(out.error === 'bad-email' ? 'bad-email' : 'error')
      try { localStorage.setItem(JOINED, String(Date.now())) } catch { /* private mode: fine */ }
      setStatus('done')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="page get-app-page">
      <Link to="/" className="back"><Icon name="back" size={18} />All storage</Link>
      <h1 className="page-title">Get the app</h1>
      <p className="muted">Where's That Tote is coming to iPhone and Android.</p>

      <ul className="perks">
        <li><Icon name="scan" size={18} /><span>Scan a label with your regular camera and the app opens right to that bin.</span></li>
        <li><Icon name="check" size={18} /><span>Labels you print today keep working.</span></li>
        <li><Icon name="upload" size={18} /><span>Move your bins over with one backup.</span></li>
        <li><Icon name="shield" size={18} /><span>Still free. Still no account.</span></li>
      </ul>

      {status === 'done' ? (
        <div className="banner ok col" role="status">
          <b>You're on the list.</b>
          <span>We'll email you when the app is out.</span>
        </div>
      ) : !waitlistUrl ? (
        <p className="muted">The waitlist opens soon.</p>
      ) : (
        <form className="form waitlist" onSubmit={submit}>
          <label className="field">
            <span>Email</span>
            <input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); if (status !== 'sending') setStatus('idle') }} autoComplete="email" inputMode="email" maxLength={200} placeholder="you@example.com" />
          </label>
          <fieldset className="field">
            <legend>My phone</legend>
            <div className="segmented" role="radiogroup" aria-label="My phone">
              {(['iPhone', 'Android'] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={platform === p} onClick={() => setPlatform(p)}>{p}</button>
              ))}
            </div>
          </fieldset>
          {/* Bot trap: hidden from people and screen readers. */}
          <input className="hp" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" />
          {status === 'bad-email' && <p className="field-error" role="alert">That email doesn't look right. Check it and try again.</p>}
          {status === 'error' && <p className="field-error" role="alert">Couldn't sign you up. Check your connection and try again.</p>}
          <button className="btn primary big" disabled={status === 'sending'}>{status === 'sending' ? 'Joining...' : 'Join the waitlist'}</button>
          <p className="hint">We'll use your email only for Where's That Tote news, like the app launch. We never sell or share it. <Link to="/privacy">Privacy policy</Link></p>
        </form>
      )}
    </div>
  )
}
