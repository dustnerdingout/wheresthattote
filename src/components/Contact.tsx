import { Icon } from './Icon'
import { CONTACT_EMAIL, contactHref } from '../lib/contact'

/** Quiet footer: report a bug or ask for a feature. */
export function ContactFooter() {
  return (
    <footer className="contact">
      <b>Something broken? Want a feature?</b>
      <p>Drop us a note. We read every one.</p>
      <a className="btn" href={contactHref}><Icon name="mail" size={18} />Email us</a>
      <small className="muted">{CONTACT_EMAIL}</small>
    </footer>
  )
}
