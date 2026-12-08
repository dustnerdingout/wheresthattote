/**
 * main.tsx: THE STARTING POINT. The browser runs this file first.
 *
 * What it does, in order:
 *   1. Starts three background jobs that must begin before anything shows on screen.
 *   2. Draws the app into the <div id="root"> that lives in index.html.
 *
 * If the whole app shows a blank white page, look here first, then open the
 * browser's DevTools console (Cmd + Option + I) for the red error message.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import { watchTheme } from './lib/theme'
import { load } from './lib/store'
import { listenForInstall } from './lib/install'
import App from './App'
import './index.css' // every style in the app lives in this one file

// 1a. Catch Android's "install this app" event early. It fires once, so if we
//     start listening late we miss it and the Install button never appears.
listenForInstall()
// 1b. Apply Light or Dark mode and follow the phone's setting if the person picked "Match phone".
watchTheme()
// 1c. Read every bin and item from the phone's storage (IndexedDB). Screens show
//     "Opening your storage..." until this finishes.
load()

// 2. Draw the app. The wrappers, from outside in:
//    StrictMode     React's dev-only safety checks (does nothing on the live site).
//    BrowserRouter  lets the address bar (/b/WT-004, /labels) choose which screen shows.
//    ToastProvider  lets any screen pop up the little "Deleted. Undo" message at the bottom.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
