import { afterEach, describe, expect, it, vi } from 'vitest'
import { getProductById } from './catalog'
import { getAnnouncement, refreshCatalog } from './liveCatalog'

afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

describe('catalogue modifié dans l’administration', () => {
  it('applique les changements une fois, puis garde la version en cache', async () => {
    const product = getProductById('tshirt-taggo')!
    const original = product.name
    const payload = {
      products: [{ slug: 'tshirt-taggo', name: 'Nouveau nom', short_description: null, description: null, status: 'active' }],
      variants: [],
      settings: { announcement: 'Livraison offerte' },
    }
    const send = vi.fn().mockImplementation(async () => new Response(JSON.stringify(payload), { headers: { etag: '"v1"' } }))
    vi.stubGlobal('fetch', send)

    expect(await refreshCatalog()).toBe(true)
    expect(product.name).toBe('Nouveau nom')
    expect(product.shortDescription).not.toBe('')
    expect(getAnnouncement()).toBe('Livraison offerte')
    expect(await refreshCatalog()).toBe(false)
    expect(send.mock.calls[1]![1].headers).toEqual({ 'if-none-match': '"v1"' })
    product.name = original
  })
})
