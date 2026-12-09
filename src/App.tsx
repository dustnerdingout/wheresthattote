/**
 * App.tsx: THE MAP OF SCREENS (the "router").
 *
 * Each <Route> says "when the address is X, show screen Y":
 *   /              Home: your bins, search, Scan to add
 *   /b/WT-004      BinPage: one bin and its items (what a scanned label opens)
 *   /scan          ScanPage: the camera scanner
 *   /labels        LabelsPage: print labels
 *   anything else  Home (so a typo in the address never shows a blank page)
 *
 * To add a new screen: make a file in src/pages, import it here, add a <Route>.
 * The live site needs vercel.json (and public/_redirects) to send every address
 * to index.html, or links like /b/WT-004 would 404 when opened directly.
 */
import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { BinPage } from './pages/BinPage'
import { LabelsPage } from './pages/LabelsPage'
import { GetAppPage } from './pages/GetAppPage'
import { PrivacyPage } from './pages/PrivacyPage'

// The scanner is "lazy": its code (including the QR reading library) only downloads
// when someone opens /scan. That keeps the first load of the app fast.
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))

export default function App() {
  // Jump to the top of the page whenever the screen changes, like a normal website.
  // (Wrapped in { } on purpose: returning a value from useEffect crashes React.)
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    // <main> tells screen readers "the content starts here" (an accessibility requirement).
    <main>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/b/:code" element={<BinPage />} />
      {/* Suspense shows a plain dark screen for the split second the scanner code is loading. */}
      <Route path="/scan" element={<Suspense fallback={<div className="scan" />}><ScanPage /></Suspense>} />
      <Route path="/labels" element={<LabelsPage />} />
      <Route path="/get-the-app" element={<GetAppPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
    </main>
  )
}
