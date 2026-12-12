// @vitest-environment node
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveAction } from '../../../api/_lib/http'
import { MAX_RAW_BODY_BYTES } from '../../../api/_lib/limits'
import type { ApiHandler } from '../../../api/_lib/vercelAdapter'
import { adapt } from '../../../api/_lib/vercelAdapter'

let server: Server | undefined

async function start(handler: ApiHandler): Promise<string> {
  server = createServer((req, res) => void adapt(handler)(req, res))
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

afterEach(async () => {
  if (server) await new Promise((resolve) => server!.close(resolve))
  server = undefined
})

describe('adapt — réponse', () => {
  it('écrit statut, en-têtes et corps JSON', async () => {
    const base = await start(async () => ({
      status: 201,
      body: { ok: true },
      headers: { 'cache-control': 'no-store' },
    }))
    const res = await fetch(`${base}/api/x`)
    expect(res.status).toBe(201)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(await res.json()).toEqual({ ok: true })
  })

  it('laisse une chaîne telle quelle (sitemap XML)', async () => {
    const base = await start(async () => ({
      status: 200,
      body: '<urlset/>',
      headers: { 'content-type': 'application/xml; charset=utf-8' },
    }))
    const res = await fetch(`${base}/sitemap.xml`)
    expect(res.headers.get('content-type')).toBe('application/xml; charset=utf-8')
    expect(await res.text()).toBe('<urlset/>')
  })

  it('ne renvoie pas de corps pour HEAD', async () => {
    const base = await start(async () => ({ status: 200, body: { ok: true } }))
    const res = await fetch(`${base}/api/x`, { method: 'HEAD' })
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('')
  })
})

describe('adapt — requête', () => {
  it('transmet méthode, URL, en-têtes et query (valeurs répétées en liste)', async () => {
    let seen: Parameters<ApiHandler>[0] | undefined
    const base = await start(async (req) => {
      seen = req
      return { status: 200, body: {} }
    })
    await fetch(`${base}/api/stripe/webhook?order_id=abc&tag=a&tag=b`, { headers: { 'x-test': '1' } })
    expect(seen?.method).toBe('GET')
    expect(seen?.url).toBe('/api/stripe/webhook?order_id=abc&tag=a&tag=b')
    expect(seen?.headers['x-test']).toBe('1')
    expect(seen?.query).toEqual({ order_id: 'abc', tag: ['a', 'b'] })
    expect(seen?.body).toBeUndefined()
  })

  it('transmet le corps BRUT, octet pour octet (signature Stripe)', async () => {
    const secret = 'whsec_test'
    const payload = '{ "id" : "evt_1",\n  "note":"café ☕  espaces   multiples" }'
    const timestamp = '1700000000'
    const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex')

    let verified = false
    const base = await start(async (req) => {
      const raw = req.body as string
      const expected = createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest()
      verified = timingSafeEqual(expected, Buffer.from(signature, 'hex'))
      return { status: verified ? 200 : 400, body: { ok: verified } }
    })

    const res = await fetch(`${base}/api/stripe/webhook`, { method: 'POST', body: payload })
    expect(res.status).toBe(200)
    expect(verified).toBe(true)
  })

  it('ne déclenche pas le parseur paresseux de req.body de Vercel (corps brut intact)', async () => {
    let received: unknown
    let lazyBodyTouched = false
    server = createServer((req, res) => {
      // Imite l'aide de Vercel : `body` parse et consomme le flux au premier accès.
      Object.defineProperty(req, 'body', {
        configurable: true,
        get: () => {
          lazyBodyTouched = true
          return { parsed: true }
        },
      })
      void adapt(async (apiReq) => {
        received = apiReq.body
        return { status: 200, body: { ok: true } }
      })(req, res)
    })
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    const payload = '{ "id" : "evt_1",  "spaced":   true }'
    const res = await fetch(`${base}/api/stripe/webhook`, { method: 'POST', body: payload })

    expect(res.status).toBe(200)
    expect(received).toBe(payload)
    expect(lazyBodyTouched).toBe(false)
  })

  it('refuse un corps trop gros avec 413', async () => {
    const base = await start(async () => ({ status: 200, body: { ok: true } }))
    const res = await fetch(`${base}/api/x`, { method: 'POST', body: 'x'.repeat(MAX_RAW_BODY_BYTES + 1) })
    expect(res.status).toBe(413)
    expect(await res.json()).toEqual({ ok: false, error: 'payload_too_large' })
  })
})

describe('adapt — erreurs', () => {
  it('répond 500 générique sans fuite du message', async () => {
    const base = await start(async () => {
      throw new Error('secret interne : clé sk_live_123')
    })
    const res = await fetch(`${base}/api/x`)
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(JSON.parse(text)).toEqual({ ok: false, error: 'internal_error' })
    expect(text).not.toContain('sk_live')
  })
})

describe('resolveAction', () => {
  const req = (url: string, query?: Record<string, string | string[]>) => ({ url, headers: {}, query })

  it('lit l’action dans le chemin', () => {
    expect(resolveAction(req('/api/stripe/webhook?x=1'), 'stripe')).toBe('webhook')
  })

  it('retombe sur query.action si l’URL est réécrite vers /api/stripe', () => {
    expect(resolveAction(req('/api/stripe', { action: 'config' }), 'stripe')).toBe('config')
    expect(resolveAction(req('/api/stripe?action=config', { action: ['config'] }), 'stripe')).toBe('config')
  })

  it('renvoie undefined sans action', () => {
    expect(resolveAction(req('/api/stripe'), 'stripe')).toBeUndefined()
  })
})
