import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppRouter } from './app/router'
import { AnimatedFavicon } from './components/AnimatedFavicon'
import { readCookieConsent } from './features/cookies/cookieConsentState'
import { applyAnalyticsConsent } from './features/cookies/googleAnalytics'

/**
 * Retire l'écran de chargement statique (index.html) une fois l'application
 * montée : le premier rendu est déjà à l'écran, il n'y a plus de flash blanc.
 */
function BootScreen() {
  useEffect(() => {
    document.getElementById('boot')?.remove()
  }, [])
  return null
}

try {
  applyAnalyticsConsent(readCookieConsent(window.localStorage)?.analytics ?? false)
} catch {
  // Stockage bloqué : aucun consentement connu, donc aucun chargement.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BootScreen />
    <AnimatedFavicon />
    <AppRouter />
  </StrictMode>,
)
