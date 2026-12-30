import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles-polish.css'
import './styles-system.css'
import { applyCachedCatalog } from './features/shop/liveCatalog'
import { AnimatedFavicon } from './components/AnimatedFavicon'
import { readCookieConsent } from './features/cookies/cookieConsentState'
import { isAdminHost, shouldBlockIndexing } from './lib/productionHost'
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

// Filet pour les pages qui n'appellent pas usePageSeo : hors production, jamais indexé.
if (shouldBlockIndexing(window.location.hostname)) {
  document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow')
}

try {
  // Aucune mesure d'audience sur l'administration.
  if (!isAdminHost(window.location.hostname)) applyAnalyticsConsent(readCookieConsent(window.localStorage)?.analytics ?? false)
} catch {
  // Stockage bloqué : aucun consentement connu, donc aucun chargement.
}

// Dernière version connue du catalogue : affichée sans attendre le réseau.
applyCachedCatalog()

// Chargé après : les textes légaux lisent les informations publiées à leur import.
void import('./app/router').then(({ AppRouter }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BootScreen />
      <AnimatedFavicon />
      <AppRouter />
    </StrictMode>,
  )
})
