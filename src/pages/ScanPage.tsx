/*
 * ScanPage ( /scan ): the in-app QR scanner, with "Type the code" as a fallback.
 *
 * How scanning works:
 *   1. Ask for the back camera (getUserMedia). The browser shows the permission prompt.
 *   2. About 8 times a second, grab a video frame and look for a QR code.
 *      Android Chrome has a built-in BarcodeDetector; iPhone doesn't, so we use the jsQR library.
 *   3. Pull the code out of the QR text (codeFromScan in lib/codes.ts) and open /b/<code>.
 *
 * If this breaks:
 *   "Can't use the camera here": the camera needs https (localhost is fine for testing).
 *   "Camera is turned off": the person blocked it; they fix it in browser settings.
 *   Camera works but nothing scans: try more light, or check codeFromScan accepts that QR's text.
 *   The camera asks every time on iPhone: that's Safari's choice per visit; installing the app helps.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import jsQR from 'jsqr'
import { Icon } from '../components/Icon'
import { codeFromScan, normalizeCode } from '../lib/codes'

type Status = 'starting' | 'running' | 'denied' | 'unavailable'

// Just enough typing for the browser's BarcodeDetector, which TypeScript doesn't know about yet.
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
declare global {
  interface Window { BarcodeDetector?: new (o: { formats: string[] }) => Detector }
}

export function ScanPage() {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<Status>('starting')
  const [track, setTrack] = useState<MediaStreamTrack | null>(null)
  const [torch, setTorch] = useState(false)
  const [miss, setMiss] = useState('')
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState('')

  // Everything camera related runs once when the page opens, and is cleaned up when it closes.
  useEffect(() => {
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    let lastMissAt = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    let detector: Detector | null = null
    try { if (window.BarcodeDetector) detector = new window.BarcodeDetector({ formats: ['qr_code'] }) } catch { detector = null }

    // A QR was read. Not ours: show a short message (at most every 2.5s). Ours: buzz and open the bin.
    function found(text: string) {
      const code = codeFromScan(text)
      if (!code) {
        if (Date.now() - lastMissAt > 2500) { lastMissAt = Date.now(); setMiss("That QR code isn't one of our labels.") }
        return false
      }
      stopped = true
      navigator.vibrate?.(30)
      navigate(`/b/${code}`, { replace: true, state: { scanned: true } })
      return true
    }

    let busy = false
    let last = 0
    // Runs every animation frame, but only scans if 120ms passed and the last scan finished.
    async function tick(t: number) {
      if (stopped) return
      raf = requestAnimationFrame(tick)
      const v = video.current
      if (busy || !v || v.readyState < 2 || t - last < 120) return
      last = t
      busy = true
      try {
        if (detector) {
          const r = await detector.detect(v)
          if (r[0]) found(r[0].rawValue)
        } else {
          // jsQR path: shrink the frame to 640px wide (faster), copy it to a canvas, read its pixels.
          const scale = Math.min(1, 640 / v.videoWidth)
          canvas.width = Math.round(v.videoWidth * scale)
          canvas.height = Math.round(v.videoHeight * scale)
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
          if (r?.data) found(r.data)
        }
      } catch { /* try the next frame */ }
      busy = false
    }

    // Start the camera. facingMode environment = the back camera.
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setStatus('unavailable')
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play()
        const tr = stream.getVideoTracks()[0]
        const caps = (tr.getCapabilities?.() ?? {}) as { torch?: boolean }
        if (caps.torch) setTrack(tr)
        setStatus('running')
        raf = requestAnimationFrame(tick)
      } catch (e) {
        setStatus((e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unavailable')
      }
    })()

    // Leaving the page: stop scanning and turn the camera off (so the green dot goes away).
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [navigate])

  useEffect(() => {
    if (!miss) return
    const t = setTimeout(() => setMiss(''), 2500)
    return () => clearTimeout(t)
  }, [miss])

  // Flashlight button. Only shows on phones whose camera reports a torch (most Android, not iPhone Safari).
  async function toggleTorch() {
    if (!track) return
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch { setTrack(null) }
  }

  // "Label won't scan?" box. Accepts WT-4, wt004, 4, and so on.
  function submitCode(e: FormEvent) {
    e.preventDefault()
    const code = normalizeCode(typed)
    if (!code) return setTypedError('Codes look like WT-004.')
    navigate(`/b/${code}`, { replace: true, state: { scanned: true } })
  }

  return (
    <div className="scan">
      <video ref={video} playsInline muted className={status === 'running' ? 'on' : ''} />
      <div className="scan-top">
        <Link to="/" className="round-btn" aria-label="Close scanner"><Icon name="close" size={18} /></Link>
        <span>Scan to add</span>
        {track ? (
          <button className={'round-btn' + (torch ? ' lit' : '')} aria-label={torch ? 'Turn off flashlight' : 'Turn on flashlight'} aria-pressed={torch} onClick={toggleTorch}><Icon name="flash" size={18} /></button>
        ) : <span className="round-spacer" />}
      </div>

      <div className="scan-mid">
        {status === 'running' || status === 'starting' ? (
          <>
            <div className="finder" aria-hidden="true"><i /><i /><i /><i /></div>
            <div className="scan-copy" aria-live="polite">
              <h1>{miss || 'Point at a bin label'}</h1>
              {!miss && <p>We'll open that bin so you can add what's inside. A blank label starts a new bin.</p>}
            </div>
          </>
        ) : (
          <div className="scan-copy">
            <h1>{status === 'denied' ? 'Camera is turned off' : "Can't use the camera here"}</h1>
            <p>{status === 'denied'
              ? 'Allow camera access for this site in your browser settings, then come back. Or type the code below.'
              : 'This browser or connection doesn’t allow the camera. Type the code from the label below.'}</p>
          </div>
        )}
      </div>

      <form className="scan-sheet" onSubmit={submitCode}>
        <label htmlFor="code">Label won't scan?</label>
        <div className="add">
          <input id="code" value={typed} onChange={(e) => { setTyped(e.target.value); setTypedError('') }} placeholder="Type the code, like WT-004" autoComplete="off" autoCapitalize="characters" className="mono" />
          <button className="btn primary">Open</button>
        </div>
        {typedError && <p className="field-error">{typedError}</p>}
      </form>
    </div>
  )
}
