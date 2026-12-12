// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import * as analytics from '../../api/analytics'
import * as reconcile from '../../api/cron/reconcile-paid-orders'
import * as orderStatus from '../../api/orders/status'
import * as sitemap from '../../api/sitemap'
import * as stripe from '../../api/stripe'
import * as subscriptions from '../../api/subscriptions'

/**
 * Garde-fou Vercel : chaque point d'entrée doit exporter par défaut une fonction
 * `(req, res)` qui ÉCRIT la réponse (sinon timeout en production) et désactiver
 * le bodyParser (corps brut du webhook Stripe).
 */
const entries = {
  'GET /api/analytics/taggo': { mod: analytics, path: '/api/analytics/taggo' },
  'GET /api/orders/status': { mod: orderStatus, path: '/api/orders/status' },
  'GET /sitemap.xml': { mod: sitemap, path: '/sitemap.xml' },
  'GET /api/stripe/config': { mod: stripe, path: '/api/stripe/config' },
  'GET /api/subscriptions/taggo': { mod: subscriptions, path: '/api/subscriptions/taggo' },
  'GET /api/cron/reconcile-paid-orders': { mod: reconcile, path: '/api/cron/reconcile-paid-orders' },
} as const

let server: Server | undefined
afterEach(async () => {
  if (server) await new Promise((resolve) => server!.close(resolve))
  server = undefined
})

describe.each(Object.entries(entries))('%s', (_name, { mod, path }) => {
  it('désactive le bodyParser', () => {
    expect(mod.config).toEqual({ api: { bodyParser: false } })
  })

  it('écrit une réponse (pas de timeout)', async () => {
    server = createServer((req, res) => void mod.default(req, res))
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      signal: AbortSignal.timeout(5000),
    })
    expect(res.status).toBeGreaterThanOrEqual(200)
    expect(res.status).toBeLessThan(600)
    await res.text()
  })
})

describe('routage /api/stripe réécrit par Vercel', () => {
  it('trouve l’action via ?action= quand l’URL est /api/stripe', async () => {
    server = createServer((req, res) => void stripe.default(req, res))
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const res = await fetch(`${base}/api/stripe?action=nope`)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ ok: false, error: 'not_found' })
  })
})
