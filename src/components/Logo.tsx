/**
 * Where's That Tote logo. Masters in brand/: wordmark-on-light.png, wordmark-on-dark.png,
 * tote-mark.png, all cut from brand/wheres-that-tote-scene.webp.
 * The header wordmark swaps to the light-lettered version in the dark theme.
 */
export function Logo() {
  return (
    <span className="logo-header" role="img" aria-label="Where's That Tote">
      <img className="logo-light" src="/wordmark.webp" width={223} height={22} alt="" />
      <img className="logo-dark" src="/wordmark-dark.webp" width={223} height={22} alt="" />
    </span>
  )
}

export function LogoMark() {
  return <img className="logo-mark" src="/tote.webp" width={208} height={120} alt="" />
}
