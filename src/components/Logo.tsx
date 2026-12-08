/**
 * Where's That Tote logo: tote with a QR tag, plus the wordmark ("tote" in orange).
 * Master: brand/wheres-that-tote-logo.webp. Cuts: brand/logo-on-light.png, logo-on-dark.png,
 * logo-mark.png (tote only), logo-mark-on-dark.png. Light or dark version shows by theme.
 */
export function Logo() {
  return (
    // Both images are in the page; CSS (.logo-light / .logo-dark) hides the wrong one for the theme.
    <span className="logo-header" role="img" aria-label="Where's That Tote">
      <img className="logo-light" src="/logo.webp" width={198} height={32} alt="" />
      <img className="logo-dark" src="/logo-dark.webp" width={198} height={32} alt="" />
    </span>
  )
}

/** Just the tote, used big in the empty state on Home. */
export function LogoMark() {
  return (
    <span className="logo-mark">
      <img className="logo-light" src="/mark.webp" width={164} height={100} alt="" />
      <img className="logo-dark" src="/mark-dark.webp" width={164} height={100} alt="" />
    </span>
  )
}
