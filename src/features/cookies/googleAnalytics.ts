/**
 * Google Analytics : chargé uniquement après consentement « Mesure d'audience »,
 * et uniquement sur le domaine de production (ni staging, ni Preview, ni local).
 */
export const GA_MEASUREMENT_ID = 'G-TZE5MS3M34'
const PRODUCTION_HOSTS = ['taggo.space', 'www.taggo.space']
const SCRIPT_ID = 'taggo-ga'

type GaWindow = Window & { dataLayer?: unknown[]; [key: `ga-disable-${string}`]: boolean }

export function applyAnalyticsConsent(granted: boolean, hostname = window.location.hostname): void {
  if (!PRODUCTION_HOSTS.includes(hostname)) return

  const target = window as unknown as GaWindow
  target[`ga-disable-${GA_MEASUREMENT_ID}`] = !granted

  if (!granted) {
    removeAnalyticsCookies(hostname)
    return
  }
  if (document.getElementById(SCRIPT_ID)) return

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
