import { describe, expect, it } from 'vitest'
import { getProductById } from './catalog'
import { applyPrices } from './livePrices'

describe('prix de la base', () => {
  it('remplace le prix affiché, puis ne signale plus de changement', () => {
    const variant = getProductById('tshirt-taggo')!.variants[0]!
    const before = { id: variant.serverVariantId!, price_cents: variant.priceCents, available: variant.available }
    const rows = [{ ...before, price_cents: 1234 }]
    expect(applyPrices(rows)).toBe(true)
    expect(variant.priceCents).toBe(1234)
    expect(applyPrices(rows)).toBe(false)
    applyPrices([before])
  })
})
