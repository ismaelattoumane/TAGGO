import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from '../../api/contact'
import { createEmailProvider, ResendEmailProvider } from '../../api/_lib/emailProvider'
import { readServerEnv } from '../../api/_lib/env'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../api/_lib/supabaseAdmin', () => ({ createServerSupabase: () => ({ rpc }) }))

const valid = { name: 'Alex', email: 'alex@example.com', subject: 'Taille', orderReference: '', message: '<b>Bonjour</b>' }
const post = (body: unknown, type = 'application/json') =>
  handler({ method: 'POST', headers: { 'content-type': type, 'x-real-ip': '203.0.113.1' }, body: JSON.stringify(body) })

function configure() {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-key')
  vi.stubEnv('EMAIL_PROVIDER_NAME', 'resend')
  vi.stubEnv('EMAIL_PROVIDER_API_KEY', 're_test')
  rpc.mockResolvedValue({ data: true, error: null })
  const send = vi.fn().mockResolvedValue(new Response('{"id":"1"}', { status: 200 }))
  vi.stubGlobal('fetch', send)
  return send
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  rpc.mockReset()
})

describe('POST /api/contact', () => {
  it('transmet le message au support avec réponse vers le visiteur, HTML échappé', async () => {
    const send = configure()
    expect((await post(valid)).status).toBe(200)
    const body = JSON.parse(send.mock.calls[0]![1].body)
    expect(body.reply_to).toBe('alex@example.com')
    expect(body.subject).toBe('[Contact] Taille')
    expect(body.html).toContain('&lt;b&gt;')
    expect(body.html).not.toContain('<b>')
  })

  it('refuse un formulaire invalide ou non JSON sans rien envoyer', async () => {
    const send = configure()
    expect((await post({ ...valid, email: 'x' })).status).toBe(400)
    expect((await post(valid, 'text/plain')).status).toBe(415)
    expect(send).not.toHaveBeenCalled()
  })

  it('ignore les robots qui remplissent le champ piège', async () => {
    const send = configure()
    expect((await post({ ...valid, website: 'spam' })).status).toBe(200)
    expect(send).not.toHaveBeenCalled()
  })

  it('applique la limite de débit', async () => {
    const send = configure()
    rpc.mockResolvedValue({ data: false, error: null })
    expect((await post(valid)).status).toBe(429)
    expect(send).not.toHaveBeenCalled()
  })

  it('n’annonce jamais un envoi impossible ou refusé', async () => {
    expect((await post(valid)).status).toBe(503)
    const send = configure()
    send.mockResolvedValue(new Response('{}', { status: 403 }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await post(valid)).status).toBe(502)
  })
})

describe('choix du fournisseur', () => {
  it('accepte la variable créée par l’intégration Resend', () => {
    expect(createEmailProvider(readServerEnv({ RESEND_API_KEY: 're_x' }))).toBeInstanceOf(ResendEmailProvider)
    expect(createEmailProvider(readServerEnv({})).name).toBe('disabled')
  })
})
