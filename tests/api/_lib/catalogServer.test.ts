import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseCatalogLookup, toCatalogEntry } from '../../../api/_lib/catalogServer'

const VARIANT_ID = '11111111-1111-4111-8111-111111111112'

const PRODUCT = {
  slug: 'tshirt-taggo',
  name: 'T-shirt TAGGO',
  status: 'active',
  description: 'Le T-shirt connecté TAGGO',
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: VARIANT_ID,
    product_id: '11111111-1111-4111-8111-111111111111',
    size: null,
    color: null,
    price_cents: 3000,
    currency: 'EUR',
    available: true,
    stock: null,
    product: PRODUCT,
    ...overrides,
  }
}

/** Faux client qui renvoie exactement la forme de PostgREST pour `product:products!inner(...)`. */
function fakeClient(data: unknown, error: unknown = null): SupabaseClient {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data, error }),
  }
  return { from: () => chain } as unknown as SupabaseClient
}

describe('toCatalogEntry', () => {
  it('lit le produit sous la clé `product` (alias PostgREST)', () => {
    const entry = toCatalogEntry(row() as never)

    expect(entry).toMatchObject({
      variantId: VARIANT_ID,
      slug: 'tshirt-taggo',
      name: 'T-shirt TAGGO',
      priceCents: 3000,
      currency: 'EUR',
      available: true,
    })
  })

  it('rend la variante indisponible si le produit n’est pas actif', () => {
    const entry = toCatalogEntry(row({ product: { ...PRODUCT, status: 'draft' } }) as never)

    expect(entry.available).toBe(false)
  })

  it('rend la variante indisponible si elle est désactivée', () => {
    expect(toCatalogEntry(row({ available: false }) as never).available).toBe(false)
  })

  it('accepte encore l’ancienne clé `products`', () => {
    const entry = toCatalogEntry(row({ product: undefined, products: [PRODUCT] }) as never)

    expect(entry.slug).toBe('tshirt-taggo')
    expect(entry.available).toBe(true)
  })

  it('ne marque jamais disponible une variante sans produit joint', () => {
    expect(toCatalogEntry(row({ product: null }) as never).available).toBe(false)
  })
})

describe('createSupabaseCatalogLookup', () => {
  it('renvoie une entrée disponible pour la forme réelle de la réponse', async () => {
    const lookup = createSupabaseCatalogLookup(fakeClient(row()))

    await expect(lookup.findVariant(VARIANT_ID)).resolves.toMatchObject({
      available: true,
      name: 'T-shirt TAGGO',
      priceCents: 3000,
    })
  })

  it('renvoie null pour un identifiant qui n’est pas un UUID', async () => {
    const lookup = createSupabaseCatalogLookup(fakeClient(row()))

    await expect(lookup.findVariant('tshirt-taggo--default')).resolves.toBeNull()
  })

  it('renvoie null si Supabase répond une erreur', async () => {
    const lookup = createSupabaseCatalogLookup(fakeClient(null, { message: 'boom' }))

    await expect(lookup.findVariant(VARIANT_ID)).resolves.toBeNull()
  })
})
