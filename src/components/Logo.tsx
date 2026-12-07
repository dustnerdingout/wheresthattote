/**
 * Where's That Tote logo (brand/wheres-that-tote.png).
 * In dark mode a white outline keeps the dark tote visible, like a sticker.
 */
export function Logo() {
  return <img className="logo-img logo-header" src="/logo-sm.webp" width={69} height={56} alt="Where's That Tote" />
}

export function LogoMark() {
  return <img className="logo-img logo-mark" src="/logo.webp" width={196} height={160} alt="" />
}
