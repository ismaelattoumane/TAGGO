import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from '../../api/withdrawal'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../api/_lib/supabaseAdmin', () => ({
  createServerSupabase: () => ({ rpc, from: () => ({ update: () => ({ eq: async () => ({}) }) }) }),
}))

const valid = { fullName: 'Alex Test', email: 'alex@example.com', orderReference: 'REF-1', details: '' }
const row = {
  id: 'w1', created_at: '2027-01-15T08:30:00Z', full_name: 'Alex Test',
  email: 'alex@example.com', order_reference: 'REF-1', details: '',
}
const post = (body: unknown) =>
  handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

function configure(status = 200) {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-key')
  vi.stubEnv('EMAIL_PROVIDER_NAME', 'resend')
  vi.stubEnv('EMAIL_PROVIDER_API_KEY', 're_test')
  rpc.mockResolvedValue({ data: row, error: null })
  const send = vi.fn().mockImplementation(async () => new Response('{"id":"1"}', { status }))
  vi.stubGlobal('fetch', send)
  return send
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  rpc.mockReset()
})

describe('POST /api/withdrawal', () => {
  it('enregistre puis accuse réception avec contenu, date et heure', async () => {
    const send = configure()
    const response = await post(valid)
    expect(response.body).toMatchObject({ ok: true, acknowledged: true })
    const ack = JSON.parse(send.mock.calls[0]![1].body)
    expect(ack.to).toEqual(['alex@example.com'])
    expect(ack.text).toContain('15 janvier 2027')
    expect(ack.text).toContain('09:30:00')
    expect(ack.text).toContain('REF-1')
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('garde la déclaration acquise si l’e-mail échoue', async () => {
    configure(500)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await post(valid)).body).toMatchObject({ ok: true, acknowledged: false })
  })

  it('refuse un lien et un formulaire incomplet sans rien enregistrer', async () => {
    configure()
    expect((await post({ ...valid, fullName: 'voir https://x.test' })).status).toBe(400)
    expect((await post({ ...valid, orderReference: '' })).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('signale le dépassement du seuil', async () => {
    configure()
    rpc.mockResolvedValue({ data: { id: null }, error: null })
    expect((await post(valid)).status).toBe(429)
  })
})
