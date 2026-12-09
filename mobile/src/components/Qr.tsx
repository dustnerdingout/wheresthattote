/**
 * Qr: draws a label's QR code. Same math as the website's Qr.tsx, so both scan the same.
 * It always points at the live site (shared/codes.ts labelUrl), so labels work with or without the app.
 */
import { useMemo } from 'react'
import QRCode from 'qrcode'
import Svg, { Path, Rect } from 'react-native-svg'
import { labelUrl } from '../../../shared/codes'

export function Qr({ code, size = 96 }: { code: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const qr = QRCode.create(labelUrl(code), { errorCorrectionLevel: 'M' })
    const n = qr.modules.size
    let d = ''
    // One 1x1 square per dark spot. +2 leaves the white border scanners need.
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`
    return { d, n: n + 4 }
  }, [code])
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} accessibilityLabel={`QR label for ${code}`}>
      <Rect width={n} height={n} fill="#fff" />
      <Path d={d} fill="#000" />
    </Svg>
  )
}
