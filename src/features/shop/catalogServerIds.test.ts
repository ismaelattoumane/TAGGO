import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listShopProducts } from './catalog'

/**
 * Le checkout n'envoie que `serverVariantId` : il doit être un UUID et exister dans
 * le seed de la migration `product_variants`, sinon l'achat échoue en « invalid_item ».
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const SEED = readFileSync(
  resolve(__dirname, '../../../supabase/migrations/20260930000000_stripe_payments.sql'),
  'utf8',
).toLowerCase()

describe('catalogue : identifiants serveur des variantes', () => {
  const variants = listShopProducts().flatMap((product) => product.variants)

  it('chaque variante porte un UUID serveur', () => {
    for (const variant of variants) {
      expect(variant.serverVariantId, variant.id).toMatch(UUID)
    }
  })

  it('chaque UUID existe dans le seed de la migration', () => {
    for (const variant of variants) {
      expect(SEED, variant.id).toContain(String(variant.serverVariantId).toLowerCase())
    }
  })
})
