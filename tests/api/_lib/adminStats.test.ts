import { describe, expect, it } from 'vitest'
import { summarize } from '../../../api/_lib/adminStats'
import { safePath } from '../../../api/_lib/analytics'

describe('statistiques d’administration', () => {
  it('sépare la période actuelle de la précédente', () => {
    const now = Date.parse('2027-01-10T12:00:00Z')
    const result = summarize([{ at: '2027-01-10T08:00:00Z', value: 3 }, { at: '2027-01-02T08:00:00Z', value: 2 }], 7, now)
    expect([result.total, result.previous, result.series.length]).toEqual([3, 2, 7])
  })

  it('n’affiche aucun code ni identifiant venant de Google', () => {
    expect(safePath('/t/TGG-AB12CD3')).toBe('/t/…')
    expect(safePath('/activate/TGG-AB12CD3')).toBe('/activate/…')
    expect(safePath('/dashboard/qr/58274746-676b')).toBe('/dashboard/qr/…')
    expect(safePath('/shop')).toBe('/shop')
  })
})
