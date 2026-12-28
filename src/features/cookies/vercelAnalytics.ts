import { isAnalyticsExcludedPath } from './googleAnalytics'

/**
 * Filtre des événements Vercel Web Analytics : les pages privées (code TAGGO,
 * identifiants, jetons de réinitialisation) ne sont jamais envoyées, et les
 * paramètres d'URL et ancres sont retirés des pages publiques.
 */
export function filterVercelEvent<T extends { url: string }>(event: T): T | null {
  const url = new URL(event.url, 'https://taggo.space')
  if (isAnalyticsExcludedPath(url.pathname)) return null
  return { ...event, url: `${url.origin}${url.pathname}` }
}
