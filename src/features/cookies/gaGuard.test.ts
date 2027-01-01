import { describe, expect, it } from 'vitest'
import { applyAnalyticsConsent, GA_MEASUREMENT_ID } from './googleAnalytics'

describe('Google Analytics et navigation interne', () => {
  it('coupe l’envoi avant même que l’adresse privée soit appliquée', () => {
    const flag = () => (window as unknown as Record<string, boolean>)[`ga-disable-${GA_MEASUREMENT_ID}`]
    applyAnalyticsConsent(true, 'taggo.space', '/')
    window.history.pushState({}, '', '/t/TGG-AB12CD3')
    expect(flag()).toBe(true)
    window.history.pushState({}, '', '/shop')
    expect(window.location.pathname).toBe('/shop')
    applyAnalyticsConsent(false, 'taggo.space', '/shop')
    window.history.pushState({}, '', '/')
  })
})
