/*
 * PrivacyPage ( /privacy ): the privacy policy, in plain language.
 * The App Store and Google Play link to this page too, so keep it true for the phone app.
 * If you change what's collected (new form, analytics, accounts), update this page first
 * and change "Last updated".
 */
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { CONTACT_EMAIL, contactHref } from '../lib/contact'

export function PrivacyPage() {
  return (
    <div className="page privacy-page">
      <Link to="/" className="back"><Icon name="back" size={18} />All storage</Link>
      <h1 className="page-title">Privacy policy</h1>
      <p className="subtitle">Last updated December 9, 2026</p>

      <section>
        <h2>The short version</h2>
        <ul>
          <li>Your bins, items and backups stay on your device. We never see them.</li>
          <li>If you join our email list, we use your email only for Where's That Tote's own marketing.</li>
          <li>We never sell, rent or share your email with anyone for their own use.</li>
          <li>No accounts, no ads, no tracking.</li>
        </ul>
      </section>

      <section>
        <h2>Your bins and items</h2>
        <p>Everything you add (bins, items, notes, locations) is saved only on your device, in your browser or in the phone app. It is never sent to us. Backup and spreadsheet files are saved wherever you choose, like your Files app or email. We can't see, restore or delete them for you.</p>
        <p>The camera is used only to read your labels, right on your device. Nothing is recorded or sent.</p>
      </section>

      <section>
        <h2>Our email list</h2>
        <p>If you join the waitlist, we collect:</p>
        <ul>
          <li>Your email address</li>
          <li>Your phone type (iPhone or Android)</li>
          <li>The date you signed up and which page you signed up from</li>
        </ul>
        <p>We use this only for our own marketing: telling you when the app launches and sharing Where's That Tote news, features and offers.</p>
        <p><b>We never sell or rent your email, and we never share it with anyone for their own marketing.</b> The list is stored in Google Sheets, which keeps it for us and doesn't use it for anything else.</p>
        <p>You can unsubscribe any time by replying to any email or writing to <a href={contactHref}>{CONTACT_EMAIL}</a>. Ask us and we'll delete your email from our list completely.</p>
      </section>

      <section>
        <h2>Links to other sites</h2>
        <p>Some product links go to Amazon. As an Amazon Associate we earn from qualifying purchases. If you click one, Amazon may use cookies under its own privacy policy. A tip link, if shown, goes to a payment site that handles your payment under its own policy. We never see your card details.</p>
      </section>

      <section>
        <h2>Running the website</h2>
        <p>Our host, Vercel, may keep basic logs (like IP address and browser type) to keep the site running and secure. We don't use analytics, ad trackers or tracking cookies.</p>
      </section>

      <section>
        <h2>Kids</h2>
        <p>Where's That Tote isn't meant for children under 13, and we don't knowingly collect their email.</p>
      </section>

      <section>
        <h2>Changes and questions</h2>
        <p>If this policy changes, we'll update this page and the date at the top. Questions? Email <a href={contactHref}>{CONTACT_EMAIL}</a>.</p>
      </section>
    </div>
  )
}
