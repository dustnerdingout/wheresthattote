import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import { watchTheme } from './lib/theme'
import { load } from './lib/store'
import { listenForInstall } from './lib/install'
import App from './App'
import './index.css'

listenForInstall()
watchTheme()
load()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
