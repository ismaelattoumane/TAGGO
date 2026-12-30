import { isAdminHost, isProductionHost } from './productionHost'
export function buildPublicTaggoUrl(publicId: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/t/${encodeURIComponent(publicId)}`
}
/**
 * Adresse imprimée dans un QR code. Elle doit rester valable toute la vie du
 * vêtement : en production (et depuis l'administration) c'est toujours
 * `https://taggo.space`, quel que soit le domaine d'où le QR est généré.
 * `VITE_QR_BASE_URL` permet de viser le staging pour les essais.
 */
export function taggoUrl(publicId: string): string {
  const { hostname, origin } = window.location
  const base =
    import.meta.env.VITE_QR_BASE_URL ||
    (isProductionHost(hostname) || isAdminHost(hostname) ? 'https://taggo.space' : origin)
  return `${base.replace(/\/+$/, '')}/t/${encodeURIComponent(publicId)}`
}
