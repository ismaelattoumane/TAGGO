import { timingSafeEqual } from 'node:crypto'
import { isUuid } from '../_lib/catalogTypes.js'
import { sendEmail } from '../_lib/emailSend.js'
import { buildDashboardUrl, buildOrderDeliveredJob, buildOrderShippedJob } from '../_lib/emailTriggers.js'
import { isServerDatabaseConfigured, readServerEnv } from '../_lib/env.js'
import { getHeader, json, jsonBody, resolveAppUrl } from '../_lib/http.js'
import { loadOrderEmailContext } from '../_lib/orderEmailContext.js'
import { createServerSupabase } from '../_lib/supabaseAdmin.js'
import type { ApiRequest, ApiResponse } from '../_lib/types.js'
import { adapt } from '../_lib/vercelAdapter.js'

/**
 * POST /api/orders/notify — réservé à l'exploitant (Bearer `CRON_SECRET`).
 *
 * Corps : { orderId, event: "shipped" | "delivered", carrierName?, trackingNumber?, trackingUrl? }
 * À appeler quand le colis part ou arrive réellement. Chaque e-mail ne part
 * qu'une fois par commande, et seulement si la commande est payée.
 */

function authorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header ?? '')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 200) : null)

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' })

  const env = readServerEnv()
  if (!env.cronSecret) return json(503, { ok: false, error: 'not_configured' })
  if (!authorized(getHeader(req, 'authorization'), env.cronSecret)) return json(401, { ok: false, error: 'unauthorized' })
  if (!isServerDatabaseConfigured(env)) return json(503, { ok: false, error: 'database_unavailable' })

  const body = (jsonBody(req) ?? {}) as Record<string, unknown>
  const orderId = typeof body.orderId === 'string' ? body.orderId : ''
  const trackingUrl = text(body.trackingUrl)
  if (!isUuid(orderId) || (body.event !== 'shipped' && body.event !== 'delivered')) {
    return json(400, { ok: false, error: 'invalid_request' })
  }
  if (trackingUrl && !trackingUrl.startsWith('https://')) return json(400, { ok: false, error: 'invalid_tracking_url' })

  const client = createServerSupabase(env)
  // `loadOrderEmailContext` ne renvoie rien pour une commande non payée.
  const context = await loadOrderEmailContext(client, orderId, buildDashboardUrl(resolveAppUrl(req, env.appUrl)))
  if (!context) return json(404, { ok: false, error: 'paid_order_not_found' })

  const job =
    body.event === 'delivered'
      ? buildOrderDeliveredJob(context)
      : buildOrderShippedJob({
          ...context,
          carrierName: text(body.carrierName),
          trackingNumber: text(body.trackingNumber),
          trackingUrl,
          estimatedDelay: null,
        })

  const status = await sendEmail(client, env, job)
  return json(status === 'sent' || status === 'duplicate' ? 200 : 502, { ok: status === 'sent', status })
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
