import { listShopProducts } from './catalog'
import type { ProductStatus } from './productTypes'

/**
 * Ce que l'administration a modifié, appliqué au catalogue affiché.
 * La dernière version connue est gardée dans le navigateur et affichée tout de
 * suite ; le serveur n'est interrogé que pour savoir si elle a changé.
 * Le montant débité reste toujours calculé par le serveur.
 */
export type CatalogPayload = {
  products: { slug: string; name: string; short_description: string | null; description: string | null; status: string }[]
  variants: { id: string; price_cents: number | null; available: boolean }[]
  announcement: string
}

const KEY = 'taggo:catalog:v1'
let announcement = ''

export const getAnnouncement = () => announcement

export function applyCatalog(payload: CatalogPayload): void {
  for (const product of listShopProducts()) {
    const row = payload.products.find((candidate) => candidate.slug === product.slug)
    if (row) {
      product.name = row.name
      // Un texte laissé vide garde celui d'origine.
      product.shortDescription = row.short_description || product.shortDescription
      product.description = row.description || product.description
      product.status = (row.status === 'active' ? 'active' : 'draft') as ProductStatus
    }
    for (const variant of product.variants) {
      const price = payload.variants.find((candidate) => candidate.id === variant.serverVariantId)
      if (price) {
        variant.priceCents = price.price_cents
        variant.available = price.available
      }
    }
  }
  announcement = payload.announcement
}

type Cached = { etag: string; payload: CatalogPayload }

function readCache(): Cached | null {
  try {
    const cached = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Cached | null
    return Array.isArray(cached?.payload?.products) && Array.isArray(cached.payload.variants) ? cached : null
  } catch {
    return null
  }
}

/** À appeler avant le premier rendu : affichage immédiat, sans attendre le réseau. */
export function applyCachedCatalog(): void {
  const cached = readCache()
  if (cached) applyCatalog(cached.payload)
}

/** `true` si le contenu a changé depuis la version affichée. */
export async function refreshCatalog(): Promise<boolean> {
  try {
    const cached = readCache()
    const response = await fetch('/api/catalog', {
      cache: 'no-cache',
      headers: cached ? { 'if-none-match': cached.etag } : {},
    })
    const etag = response.headers.get('etag') ?? ''
    if (!response.ok || (cached && cached.etag === etag)) return false
    const payload = (await response.json()) as CatalogPayload
    if (!Array.isArray(payload.products)) return false
    applyCatalog(payload)
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ etag, payload }))
    } catch {
      // Stockage indisponible : le contenu reste affiché pour cette visite.
    }
    return true
  } catch {
    return false
  }
}
