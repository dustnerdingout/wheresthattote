// The QR points at https://www.wheresthattote.com/b/<code> (binUrl in lib/codes.ts).
// errorCorrectionLevel 'M' lets it still scan with about 15% of it scratched or dirty.
import { useMemo } from 'react'
import QRCode from 'qrcode'

/** Crisp SVG QR code built from the module matrix. No HTML injection. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { d, size } = useMemo(() => {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
    const n = qr.modules.size
    let p = ''
    // Draw one 1x1 square per dark spot. The +2 leaves a white border (the "quiet zone") scanners need.
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) p += `M${c + 2} ${r + 2}h1v1h-1z`
    return { d: p, size: n + 4 }
  }, [text])
  return (
    <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect width="100%" height="100%" fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}
