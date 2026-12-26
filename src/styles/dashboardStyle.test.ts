import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'src/styles/dashboard.css'), 'utf8')

/** Retourne le bloc de déclarations d'un sélecteur exact. */
function block(selector: string): string {
  const start = css.indexOf(`${selector} {`)
  expect(start, `${selector} introuvable`).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('le tableau de bord suit la charte du site', () => {
  it('le bouton principal est violet, comme partout ailleurs, pas bleu marine', () => {
    const primary = block('.dashboard-shell .primary-button')
    expect(primary).toContain('var(--color-primary')
    expect(primary).not.toContain('var(--d-navy)')
  })

  it('le fond reprend le dégradé de la marque, sans gris froid en dur', () => {
    expect(css).toMatch(/--d-bg:\s*linear-gradient\(/)
    expect(css).not.toMatch(/--d-bg:\s*#f6f4f7/)
  })

  it('les cartes utilisent les arrondis du design system', () => {
    expect(css).toMatch(/--d-radius:\s*var\(--radius-2xl/)
  })
})
