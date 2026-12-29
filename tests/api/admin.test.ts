import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from '../../api/admin'

const state = vi.hoisted(() => ({ isAdmin: true, update: vi.fn() }))
vi.mock('../../api/_lib/supabaseAdmin', () => ({
  extractBearerToken: (header?: string) => header?.slice(7) || null,
  resolveAuthenticatedUser: async (_client: unknown, token: string | null) => (token ? { id: 'u1' } : null),
  createServerSupabase: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.isAdmin ? { user_id: 'u1' } : null }) }) }),
      update: (values: unknown) => ({ eq: async () => (state.update(values), { error: null }) }),
    }),
  }),
}))

const jwt = (aal: string) => `h.${Buffer.from(JSON.stringify({ aal })).toString('base64url')}.s`
const body = { variantId: '11111111-1111-4111-8111-111111111112', priceCents: 2500, available: true }
const call = (token: string | null, payload: unknown = body) => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-key')
  return handler({
    method: 'POST',
    query: { action: 'price' },
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
  state.isAdmin = true
  state.update.mockReset()
})

describe('/api/admin', () => {
  it('refuse sans session, sans rôle ou sans double authentification', async () => {
    expect((await call(null)).status).toBe(401)
    expect((await call(jwt('aal1'))).body).toMatchObject({ error: 'mfa_required' })
    state.isAdmin = false
    expect((await call(jwt('aal2'))).status).toBe(403)
    expect(state.update).not.toHaveBeenCalled()
  })

  it('n’accepte qu’un prix plausible', async () => {
    expect((await call(jwt('aal2'), { ...body, priceCents: -1 })).status).toBe(400)
    expect((await call(jwt('aal2'))).status).toBe(200)
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ price_cents: 2500, currency: 'EUR' }))
  })
})
