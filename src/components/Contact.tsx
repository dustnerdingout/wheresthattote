import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { waitlistUrl } from '../lib/links'
import { hasJoined } from '../pages/GetAppPage'
import { contactHref } from '../lib/contact'

// The email address and subject live in lib/contact.ts.
/** Home card for the phone app waitlist. Hidden until VITE_WAITLIST_URL is set. */
export function GetAppCard() {
  if (!waitlistUrl) return null
  const joined = hasJoined()
  return (
    <div className="list menu get-app">
      <Link className="menu-row" to="/get-the-app?from=home">
        <span className="menu-icon"><Icon name="phone" /></span>
        <span className="row-main"><b>Get the phone app</b><small>{joined ? "You're on the waitlist" : 'Coming to iPhone and Android. Join the waitlist.'}</small></span>
        <span className="row-arrow"><Icon name="chevron" size={18} /></span>
      </Link>
    </div>
  )
}

/** Quiet footer: report a bug or ask for a feature. */
export function ContactFooter() {
  return (
    <footer className="contact">
      <b>Something broken? Want a feature?</b>
      <p>Drop us a note. We read every one.</p>
      <a className="btn" href={contactHref}><Icon name="mail" size={18} />Email us</a>
      <Link to="/privacy" className="privacy-link">Privacy policy</Link>
    </footer>
  )
}
