import { supabase } from '../../lib/supabase'
import { listShopProducts } from './catalog'

export type PriceRow = { id: string; price_cents: number | null; available: boolean }

/** Applique au catalogue affiché les prix réellement facturés (ceux de la base). */
export function applyPrices(rows: PriceRow[]): boolean {
  let changed = false
  for (const variant of listShopProducts().flatMap((product) => product.variants)) {
    const row = rows.find((candidate) => candidate.id === variant.serverVariantId)
    if (!row || (row.price_cents === variant.priceCents && row.available === variant.available)) continue
    variant.priceCents = row.price_cents
    variant.available = row.available
    changed = true
  }
  return changed
}

export async function loadLivePrices(): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('product_variants').select('id, price_cents, available')
  return error ? false : applyPrices((data ?? []) as PriceRow[])
}
