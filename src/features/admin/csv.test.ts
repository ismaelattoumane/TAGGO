import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('export CSV', () => {
  it('neutralise les formules et échappe les guillemets', () => {
    expect(toCsv([['=1+1', 'a"b']])).toBe('"\'=1+1";"a""b"')
  })
})
