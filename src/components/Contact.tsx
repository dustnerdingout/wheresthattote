import { Icon } from './Icon'
import { contactHref } from '../lib/contact'

// The email address and subject live in lib/contact.ts.
/** Quiet footer: report a bug or ask for a feature. */
export function ContactFooter() {
  return (
    <footer className="contact">
      <b>Something broken? Want a feature?</b>
      <p>Drop us a note. We read every one.</p>
      <a className="btn" href={contactHref}><Icon name="mail" size={18} />Email us</a>
    </footer>
  )
}
