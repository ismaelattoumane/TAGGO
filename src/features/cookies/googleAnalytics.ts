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

export function applyAnalyticsConsent(
  granted: boolean,
  hostname = window.location.hostname,
  pathname = window.location.pathname,
): void {
  if (!isProductionHost(hostname)) return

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
