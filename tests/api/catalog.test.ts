import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from '../../api/catalog'

vi.mock('../../api/_lib/supabaseAdmin', () => ({
  createServerSupabase: () => ({
    from: () => ({
      select: () => ({
        order: async () => ({ data: [], error: null }),
        then: (resolve: (value: unknown) => void) => resolve({ data: [{ key: 'announcement', value: 'Bonjour' }], error: null }),
      }),
    }),
  }),
}))

afterEach(() => vi.unstubAllEnvs())

describe('GET /api/catalog', () => {
  it('répond 304 tant que rien n’a changé', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-key')
    const first = await handler({ method: 'GET', headers: {} })
    expect(first.body).toMatchObject({ settings: { announcement: 'Bonjour' } })
    const etag = first.headers!.etag!
    expect(first.headers!['cache-control']).toContain('s-maxage=30')
    expect((await handler({ method: 'GET', headers: { 'if-none-match': etag } })).status).toBe(304)
  })
})
