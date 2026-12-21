import { describe, expect, it } from 'vitest'
import { niceScale } from './scanFormat'

describe('niceScale', () => {
  it('donne une échelle minimale pour un très petit maximum', () => {
    expect(niceScale(1)).toEqual({ top: 1, ticks: [0, 1] })
    expect(niceScale(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] })
  })

  it('arrondit au pas lisible suivant, avec 4 graduations au plus', () => {
    expect(niceScale(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] })
    expect(niceScale(23)).toEqual({ top: 30, ticks: [0, 10, 20, 30] })
    expect(niceScale(130)).toEqual({ top: 150, ticks: [0, 50, 100, 150] })
  })

  it('ne propose que des entiers, même pour de grands volumes', () => {
    for (const max of [1, 2, 9, 17, 99, 101, 4_321, 98_765]) {
      const { top, ticks } = niceScale(max)
      expect(top, `max=${max}`).toBeGreaterThanOrEqual(max)
      expect(ticks.length - 1, `max=${max}`).toBeLessThanOrEqual(4)
      expect(ticks.every(Number.isInteger), `max=${max}`).toBe(true)
    }
  })

  it('reste valide sans donnée exploitable', () => {
    expect(niceScale(0)).toEqual({ top: 1, ticks: [0, 1] })
    expect(niceScale(Number.NaN)).toEqual({ top: 1, ticks: [0, 1] })
  })
})
