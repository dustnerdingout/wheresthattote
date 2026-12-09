/** Where feedback goes, for the website and the app. The subject line helps sort the inbox. */
export const CONTACT_EMAIL = 'hello@wheresthattote.com'
/** A mailto: link opens the person's email app with the address and subject filled in. */
export const contactHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Where's That Tote feedback")}`
