import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// PostgREST ne connaît pas de relation « product » ni « variant » : sans alias
// vers les tables réelles, la requête échoue (PGRST200) et aucun e-mail ne part.
describe('requête de l’e-mail de commande', () => {
  it('joint products et product_variants sous les alias attendus', () => {
    const source = readFileSync('api/_lib/orderEmailContext.ts', 'utf8')
    expect(source).toContain('product:products(name)')
    expect(source).toContain('variant:product_variants(size, color)')
  })
})
