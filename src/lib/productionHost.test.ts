import { describe, expect, it } from 'vitest'
import { shouldBlockIndexing } from './productionHost'

describe('shouldBlockIndexing', () => {
  it('laisse la production indexable', () => {
    expect(shouldBlockIndexing('taggo.space')).toBe(false)
    expect(shouldBlockIndexing('www.taggo.space')).toBe(false)
  })

  it('bloque le staging, les Previews et les domaines inconnus', () => {
    expect(shouldBlockIndexing('taggo-git-staging-dvltracker-2008s-projects.vercel.app')).toBe(true)
    expect(shouldBlockIndexing('autre-domaine.example')).toBe(true)
  })

  it('ignore le développement local', () => {
    expect(shouldBlockIndexing('localhost')).toBe(false)
  })
})
