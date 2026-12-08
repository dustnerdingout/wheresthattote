import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { BinPage } from './pages/BinPage'
import { LabelsPage } from './pages/LabelsPage'

const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })))

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <main>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/b/:code" element={<BinPage />} />
      <Route path="/scan" element={<Suspense fallback={<div className="scan" />}><ScanPage /></Suspense>} />
      <Route path="/labels" element={<LabelsPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
    </main>
  )
}
