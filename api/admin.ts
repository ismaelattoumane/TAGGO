import { isUuid } from './_lib/catalogTypes.js'
import { sendEmail } from './_lib/emailSend.js'
import { buildDashboardUrl, buildOrderDeliveredJob, buildOrderShippedJob } from './_lib/emailTriggers.js'
import { isServerDatabaseConfigured, readServerEnv } from './_lib/env.js'
import { getHeader, json, jsonBody, resolveAppUrl } from './_lib/http.js'
import { loadOrderEmailContext } from './_lib/orderEmailContext.js'
import { retrieveShippingAddress } from './_lib/stripeGateway.js'
import { createServerSupabase, extractBearerToken, resolveAuthenticatedUser } from './_lib/supabaseAdmin.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'

/**
 * /api/admin?action=… — administration (produits, commandes, expéditions).
 *
 * Chaque appel exige : un jeton Supabase valide, un compte inscrit dans
 * `admin_users` et une session validée en double authentification (aal2).
 * Masquer la page côté navigateur ne protège rien : tout se décide ici.
 */

/** Le jeton est déjà vérifié par `getUser` : on ne lit ici que son niveau d'authentification. */
function assuranceLevel(token: string): string {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()).aal ?? 'aal1'
  } catch {
    return 'aal1'
  }
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 200) : null)

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  const env = readServerEnv()
  if (!isServerDatabaseConfigured(env)) return json(503, { ok: false, error: 'unavailable' })

  const client = createServerSupabase(env)
  const token = extractBearerToken(getHeader(req, 'authorization') ?? undefined)
  const user = await resolveAuthenticatedUser(client, token)
  if (!user || !token) return json(401, { ok: false, error: 'unauthorized' })

  const admin = await client.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
  if (admin.error || !admin.data) return json(403, { ok: false, error: 'forbidden' })
  if (assuranceLevel(token) !== 'aal2') return json(403, { ok: false, error: 'mfa_required' })

  const action = typeof req.query?.action === 'string' ? req.query.action : ''
  const method = (req.method ?? 'GET').toUpperCase()
  const body = (method === 'POST' ? (jsonBody(req) ?? {}) : {}) as Record<string, unknown>

  if (method === 'GET' && action === 'products') {
    const { data, error } = await client
      .from('product_variants')
      .select('id, size, color, price_cents, available, product:products(name, status)')
      .order('id')
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true, variants: data })
  }

  if (method === 'POST' && action === 'price') {
    const price = body.priceCents
    const valid = price === null || (Number.isInteger(price) && (price as number) >= 100 && (price as number) <= 100000)
    if (typeof body.variantId !== 'string' || !isUuid(body.variantId) || !valid || typeof body.available !== 'boolean') {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    const { error } = await client
      .from('product_variants')
      .update({ price_cents: price, currency: price === null ? null : 'EUR', available: body.available, updated_at: new Date().toISOString() })
      .eq('id', body.variantId)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
  }

  if (method === 'GET' && action === 'orders') {
    const { data, error } = await client
      .from('orders')
      .select('id, paid_at, subtotal_cents, order_items(quantity, product:products(name), variant:product_variants(size, color)), shipment:order_shipments(status, carrier_name, tracking_number)')
      .not('paid_at', 'is', null)
      .order('paid_at', { ascending: false })
      .limit(100)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true, orders: data })
  }

  const orderId = typeof body.orderId === 'string' ? body.orderId : String(req.query?.order_id ?? '')
  if (!isUuid(orderId)) return json(400, { ok: false, error: 'invalid_request' })

  if (method === 'GET' && action === 'address') {
    // L'adresse reste chez Stripe : elle est lue à la demande, jamais recopiée.
    const { data } = await client.from('orders').select('stripe_checkout_session_id').eq('id', orderId).maybeSingle()
    const sessionId = (data as { stripe_checkout_session_id: string | null } | null)?.stripe_checkout_session_id
    if (!sessionId || !env.stripeSecretKey) return json(404, { ok: false, error: 'address_unavailable' })
    try {
      return json(200, { ok: true, address: await retrieveShippingAddress(env.stripeSecretKey, sessionId) })
    } catch {
      return json(502, { ok: false, error: 'address_unavailable' })
    }
  }

  if (method === 'POST' && action === 'ship') {
    const event = body.event
    const trackingUrl = text(body.trackingUrl)
    if ((event !== 'shipped' && event !== 'delivered') || (trackingUrl && !trackingUrl.startsWith('https://'))) {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    // Rien n'est renvoyé pour une commande non payée.
    const context = await loadOrderEmailContext(client, orderId, buildDashboardUrl(resolveAppUrl(req, env.appUrl)))
    if (!context) return json(404, { ok: false, error: 'paid_order_not_found' })

    const tracking = { carrier_name: text(body.carrierName), tracking_number: text(body.trackingNumber), tracking_url: trackingUrl }
    const { error } = await client.from('order_shipments').upsert({
      order_id: orderId,
      status: event,
      ...(event === 'shipped' ? tracking : {}),
      updated_at: new Date().toISOString(),
    })
    if (error) return json(503, { ok: false, error: 'unavailable' })

    const email = await sendEmail(
      client,
      env,
      event === 'delivered'
        ? buildOrderDeliveredJob(context)
        : buildOrderShippedJob({
            ...context,
            carrierName: tracking.carrier_name,
            trackingNumber: tracking.tracking_number,
            trackingUrl,
            estimatedDelay: null,
          }),
    )
    return json(200, { ok: true, email })
  }

  return json(404, { ok: false, error: 'not_found' })
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
