import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { applyAnalyticsConsent } from './googleAnalytics'

const script = () => document.getElementById('taggo-ga')

beforeEach(() => script()?.remove())

describe('Google Analytics soumis au consentement', () => {
  it('n’est plus chargé en dur par index.html', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    expect(html).not.toMatch(/googletagmanager|gtag\(/)
  })

  it('ne charge rien sans consentement', () => {
    applyAnalyticsConsent(false, 'taggo.space')
    expect(script()).toBeNull()
  })

  it('ne charge rien hors production, même avec consentement', () => {
    applyAnalyticsConsent(true, 'taggo-git-staging.vercel.app')
    expect(script()).toBeNull()
  })

  it('charge une seule fois le script après consentement', () => {
    applyAnalyticsConsent(true, 'taggo.space')
    applyAnalyticsConsent(true, 'taggo.space')
    expect(document.querySelectorAll('#taggo-ga')).toHaveLength(1)
  })
})
