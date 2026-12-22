import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './styles/tokens.premium.css'
import App from './App.tsx'
import { EDITION, EDITION_CONFIG } from './config/edition'

if (typeof document !== 'undefined') {
  document.documentElement.dataset.edition = EDITION
  document.title = EDITION_CONFIG.appName
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration failed silently
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
