import { isProductionHost } from '../../lib/productionHost'

/**
 * Google Analytics : chargé uniquement après consentement « Mesure d'audience »,
 * et uniquement sur le domaine de production (ni staging, ni Preview, ni local).
 */
export const GA_MEASUREMENT_ID = 'G-TZE5MS3M34'
const SCRIPT_ID = 'taggo-ga'

type GaWindow = Window & { dataLayer?: unknown[]; [key: `ga-disable-${string}`]: boolean }

/**
 * Pages où Google ne reçoit rien, même avec consentement : elles contiennent un
 * code TAGGO, un identifiant ou des données de compte dans l'adresse.
 */
const EXCLUDED_PREFIXES = [
  '/t/', '/qr/', '/activate', '/dashboard', '/login', '/register',
  '/forgot-password', '/reset-password', '/admin', '/cart', '/checkout', '/retractation',
]

export function isAnalyticsExcludedPath(pathname: string): boolean {
  return EXCLUDED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`) || pathname === prefix.replace(/\/$/, ''))
}

let consentGranted = false

function refreshDisableFlag(pathname: string): void {
  const target = window as unknown as GaWindow
  target[`ga-disable-${GA_MEASUREMENT_ID}`] = !consentGranted || isAnalyticsExcludedPath(pathname)
}

/** À appeler à chaque navigation : bloque l'envoi sur les pages privées. */
export function syncAnalyticsPath(pathname: string, hostname = window.location.hostname): void {
  if (!isProductionHost(hostname)) return
  refreshDisableFlag(pathname)
}

let historyGuarded = false

/**
 * Google suit lui-même les changements d'adresse d'une application web, avant que
 * React n'ait réagi. Le blocage est donc posé AVANT que l'adresse change, et
 * l'adresse précédente (peut-être privée) n'est pas transmise.
 */
function guardHistory(): void {
  if (historyGuarded) return
  historyGuarded = true
  const apply = (url: string | URL | null | undefined) => {
    if (url != null) refreshDisableFlag(new URL(url, window.location.href).pathname)
    const target = window as unknown as GaWindow
    // gtag lit l'objet `arguments`.
    const push: (...args: unknown[]) => void = function () {
      // eslint-disable-next-line prefer-rest-params
      target.dataLayer?.push(arguments)
    }
    push('set', { page_referrer: window.location.origin })
  }
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = window.history[method].bind(window.history)
    window.history[method] = (data: unknown, unused: string, url?: string | URL | null) => {
      apply(url)
      original(data, unused, url)
    }
  }
  window.addEventListener('popstate', () => refreshDisableFlag(window.location.pathname), true)
}

export function applyAnalyticsConsent(
  granted: boolean,
  hostname = window.location.hostname,
  pathname = window.location.pathname,
): void {
  if (!isProductionHost(hostname)) return

  guardHistory()
  consentGranted = granted
  refreshDisableFlag(pathname)

  if (!granted) {
    removeAnalyticsCookies(hostname)
    return
  }
  if (document.getElementById(SCRIPT_ID)) return

  const target = window as unknown as GaWindow
  const dataLayer = (target.dataLayer ??= [])
  // gtag.js attend l'objet `arguments` lui-même, pas un tableau.
  const gtag: (...args: unknown[]) => void = function () {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments)
  }
  gtag('js', new Date())
  gtag('config', GA_MEASUREMENT_ID)

  const script = document.createElement('script')
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  document.head.appendChild(script)
}

/** Au retrait du consentement, supprime les cookies `_ga*` déjà déposés. */
function removeAnalyticsCookies(hostname: string): void {
  const domain = hostname.replace(/^www\./, '')
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim()
    if (!name.startsWith('_ga')) continue
    for (const scope of ['', `; domain=.${domain}`]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${scope}`
    }
  }
}
