import { adminStats } from './_lib/adminStats.js'
import { moderationRead, moderationWrite } from './_lib/moderation.js'
import { readDetails, SETTING_KEYS } from './_lib/adminDetails.js'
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
 * /api/admin?action=… — administration (produits, commandes, TAGGO, rétractations).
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

async function route(req: ApiRequest, actor: { id: string }): Promise<ApiResponse> {
  const env = readServerEnv()
  if (!isServerDatabaseConfigured(env)) return json(503, { ok: false, error: 'unavailable' })

  const client = createServerSupabase(env)
  const token = extractBearerToken(getHeader(req, 'authorization') ?? undefined)
  const user = await resolveAuthenticatedUser(client, token)
  if (!user || !token) return json(401, { ok: false, error: 'unauthorized' })

  const admin = await client.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
  if (admin.error || !admin.data) return json(403, { ok: false, error: 'forbidden' })
  if (assuranceLevel(token) !== 'aal2') return json(403, { ok: false, error: 'mfa_required' })

  actor.id = user.id
  const action = typeof req.query?.action === 'string' ? req.query.action : ''
  const method = (req.method ?? 'GET').toUpperCase()
  const body = (method === 'POST' ? (jsonBody(req) ?? {}) : {}) as Record<string, unknown>

  if (method === 'GET' && action === 'stats') {
    const [orders, shipments, stock, withdrawals, reports] = await Promise.all([
      client.from('orders').select('subtotal_cents, status').not('paid_at', 'is', null).limit(1000),
      client.from('order_shipments').select('order_id', { count: 'exact', head: true }),
      client.from('qr_codes').select('id', { count: 'exact', head: true }).is('owner_id', null),
      client.from('withdrawal_requests').select('id', { count: 'exact', head: true }).is('handled_at', null),
      client.from('link_reports').select('id', { count: 'exact', head: true }).is('resolved_at', null),
    ])
    if (orders.error || shipments.error || stock.error || withdrawals.error) return json(503, { ok: false, error: 'unavailable' })
    const paid = (orders.data ?? []) as { subtotal_cents: number; status: string }[]
    return json(200, {
      ok: true,
      stats: {
        orders: paid.length,
        revenueCents: paid.filter((order) => order.status !== 'refunded').reduce((sum, order) => sum + order.subtotal_cents, 0),
        toShip: Math.max(0, paid.length - (shipments.count ?? 0)),
        stock: stock.count ?? 0,
        withdrawals: withdrawals.count ?? 0,
        reports: reports.count ?? 0,
      },
    })
  }

  if (method === 'GET' && action === 'stats2') {
    const days = [7, 30, 90].includes(Number(req.query?.days)) ? Number(req.query?.days) : 30
    return adminStats(client, days)
  }
  const moderation = method === 'GET' ? await moderationRead(client, action) : await moderationWrite(client, action, body, user.id)
  if (moderation) return moderation

  if (method === 'GET') {
    const id = String(req.query?.id ?? req.query?.order_id ?? '')
    const details = await readDetails(client, action, id)
    if (details) return details
  }

  if (method === 'GET' && action === 'settings') {
    const { data, error } = await client.from('site_settings').select('key, value')
    if (error) return json(503, { ok: false, error: 'unavailable' })
    const settings = Object.fromEntries(((data ?? []) as { key: string; value: string }[]).map((row) => [row.key, row.value]))
    return json(200, { ok: true, settings })
  }

  if (method === 'POST' && action === 'settings') {
    const { key, value } = body
    if (typeof key !== 'string' || !SETTING_KEYS.includes(key) || typeof value !== 'string' || value.length > (key === 'announcement' ? 200 : 30000)) {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    const { error } = await client.from('site_settings').upsert({ key, value: value.trim(), updated_at: new Date().toISOString() })
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
  }

  if (method === 'POST' && action === 'product') {
    const { productId, name, shortDescription, description, status } = body
    if (
      typeof productId !== 'string' || !isUuid(productId) ||
      typeof name !== 'string' || !name.trim() || name.length > 120 ||
      typeof shortDescription !== 'string' || shortDescription.length > 200 ||
      typeof description !== 'string' || description.length > 2000 ||
      (status !== 'active' && status !== 'draft')
    ) {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    const { error } = await client
      .from('products')
      .update({ name: name.trim(), short_description: shortDescription.trim(), description: description.trim(), status, updated_at: new Date().toISOString() })
      .eq('id', productId)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
  }

  if (method === 'GET' && action === 'products') {
    const { data, error } = await client
      .from('product_variants')
      .select('id, size, color, price_cents, available, product:products(name, status)')
      .order('id')
    const products = await client.from('products').select('id, name, short_description, description, status').order('slug')
    return error || products.error
      ? json(503, { ok: false, error: 'unavailable' })
      : json(200, { ok: true, variants: data, products: products.data })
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
      .select('id, paid_at, subtotal_cents, order_items(quantity, product_type, product:products(name), variant:product_variants(size, color)), shipment:order_shipments(status, carrier_name, tracking_number)')
      .not('paid_at', 'is', null)
      .order('paid_at', { ascending: false })
      .limit(100)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true, orders: data })
  }

  if (method === 'GET' && action === 'taggos') {
    const [codes, blocks] = await Promise.all([
      client.from('qr_codes').select('id, public_id, lifecycle_status, owner_id').order('created_at', { ascending: false }).limit(500),
      client.from('taggo_blocks').select('qr_code_id'),
    ])
    if (codes.error || blocks.error) return json(503, { ok: false, error: 'unavailable' })
    const blocked = new Set((blocks.data ?? []).map((row: { qr_code_id: string }) => row.qr_code_id))
    // L'identifiant du propriétaire ne sort pas : seul « attribué ou non » est utile.
    const taggos = (codes.data ?? []).map((row: { id: string; public_id: string; lifecycle_status: string; owner_id: string | null }) => ({
      id: row.id,
      public_id: row.public_id,
      lifecycle_status: row.lifecycle_status,
      owned: row.owner_id !== null,
      blocked: blocked.has(row.id),
    }))
    return json(200, { ok: true, taggos })
  }

  if (method === 'POST' && action === 'block') {
    if (typeof body.qrId !== 'string' || !isUuid(body.qrId) || typeof body.blocked !== 'boolean') {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    const { error } = body.blocked
      ? await client.from('taggo_blocks').upsert({ qr_code_id: body.qrId, reason: 'admin' })
      : await client.from('taggo_blocks').delete().eq('qr_code_id', body.qrId)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
  }

  if (method === 'POST' && action === 'stock') {
    const quantity = body.quantity
    if (!Number.isInteger(quantity) || (quantity as number) < 1 || (quantity as number) > 50) {
      return json(400, { ok: false, error: 'invalid_request' })
    }
    const { error } = await client.rpc('provision_taggo_stock', { p_quantity: quantity })
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
  }

  if (method === 'GET' && action === 'withdrawals') {
    const { data, error } = await client
      .from('withdrawal_requests')
      .select('id, created_at, full_name, email, order_reference, details, handled_at')
      .order('created_at', { ascending: false })
      .limit(100)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true, withdrawals: data })
  }

  if (method === 'POST' && action === 'handled') {
    if (typeof body.id !== 'string' || !isUuid(body.id)) return json(400, { ok: false, error: 'invalid_request' })
    const { error } = await client.from('withdrawal_requests').update({ handled_at: body.handled === false ? null : new Date().toISOString() }).eq('id', body.id)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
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

  if (method === 'POST' && action === 'unship') {
    const { error } = await client.from('order_shipments').delete().eq('order_id', orderId)
    return error ? json(503, { ok: false, error: 'unavailable' }) : json(200, { ok: true })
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

/** Toute modification réussie est inscrite au journal (sans contenu saisi). */
export async function handler(req: ApiRequest): Promise<ApiResponse> {
  const actor = { id: '' }
  const response = await route(req, actor)
  if ((req.method ?? '').toUpperCase() === 'POST' && response.status === 200 && actor.id) {
    try {
      const body = (jsonBody(req) ?? {}) as Record<string, unknown>
      const details = ['orderId', 'qrId', 'userId', 'variantId', 'productId', 'id', 'key', 'event', 'quantity', 'blocked', 'banned', 'resolved', 'priceCents']
        .filter((field) => body[field] !== undefined)
        .map((field) => `${field}=${String(body[field]).slice(0, 40)}`)
        .join(' ')
      await createServerSupabase(readServerEnv()).from('admin_audit').insert({ admin_id: actor.id, action: String(req.query?.action ?? ''), details })
    } catch {
      console.warn('[admin] audit not written')
    }
  }
  return response
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
