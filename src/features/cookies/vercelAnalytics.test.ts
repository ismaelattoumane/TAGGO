import { describe, expect, it } from 'vitest'
import { filterVercelEvent } from './vercelAnalytics'

describe('filterVercelEvent', () => {
  it.each(['/t/TGG-ABC1234', '/dashboard/qr/123', '/reset-password#access_token=x', '/checkout/success?session_id=cs_1', '/activate'])(
    'n’envoie rien pour %s',
    (path) => {
      expect(filterVercelEvent({ url: `https://taggo.space${path}` })).toBeNull()
    },
  )

  it('retire paramètres et ancre d’une page publique', () => {
    expect(filterVercelEvent({ url: 'https://taggo.space/shop?email=a@b.fr#x' })?.url).toBe('https://taggo.space/shop')
  })
})
