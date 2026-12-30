import type { SupabaseClient } from '@supabase/supabase-js'
import { googleReport } from './analytics.js'
import { isUuid } from './catalogTypes.js'
import { json } from './http.js'
import type { ApiResponse } from './types.js'

/** Lectures détaillées de l'administration. L'appelant a déjà vérifié les droits. */

export const SETTING_KEYS = ['announcement', 'business', 'faq', 'legal_terms', 'legal_privacy', 'legal_notice', 'legal_cookies', 'legal_shipping']

const unavailable = () => json(503, { ok: false, error: 'unavailable' })
const DAY = 86_400_000

function perDay(rows: { at: string }[], days = 30): { day: string; count: number }[] {
  const counts = new Map<string, number>()
  for (let i = days - 1; i >= 0; i -= 1) counts.set(new Date(Date.now() - i * DAY).toISOString().slice(0, 10), 0)
  for (const { at } of rows) {
    const day = at.slice(0, 10)
    if (counts.has(day)) counts.set(day, counts.get(day)! + 1)
  }
  return [...counts].map(([day, count]) => ({ day, count }))
}

export async function readDetails(client: SupabaseClient, action: string, id: string): Promise<ApiResponse | null> {
  if (action === 'users') {
    const { data, error } = await client.auth.admin.listUsers({ page: 1, perPage: 200 })
    if (error) return unavailable()
    return json(200, {
      ok: true,
      users: data.users.map((user) => ({
        id: user.id,
        email: user.email ?? '',
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at ?? null,
        confirmed: Boolean(user.email_confirmed_at),
      })),
    })
  }

  if (action === 'user') {
    if (!isUuid(id)) return json(400, { ok: false, error: 'invalid_request' })
    const [profile, taggos, orders] = await Promise.all([
      client.from('profiles').select('first_name, last_name, display_name').eq('id', id).maybeSingle(),
      client.from('qr_codes').select('id, public_id, lifecycle_status').eq('owner_id', id),
      client.from('orders').select('id, status, subtotal_cents, paid_at, created_at').eq('customer_id', id).order('created_at', { ascending: false }),
    ])
    if (profile.error || taggos.error || orders.error) return unavailable()
    return json(200, { ok: true, profile: profile.data, taggos: taggos.data, orders: orders.data })
  }

  if (action === 'taggo') {
    if (!isUuid(id)) return json(400, { ok: false, error: 'invalid_request' })
    const [code, scans, subscription] = await Promise.all([
      client.from('qr_codes').select('public_id, title, destination_url, lifecycle_status, owner_id, created_at').eq('id', id).maybeSingle(),
      client.from('taggo_scans').select('scanned_at', { count: 'exact' }).eq('qr_code_id', id).gt('scanned_at', new Date(Date.now() - 30 * DAY).toISOString()).limit(1000),
      client.from('subscriptions').select('status, ends_at').eq('qr_code_id', id).maybeSingle(),
    ])
    if (code.error || !code.data) return unavailable()
    const row = code.data as { owner_id: string | null }
    const owner = row.owner_id ? (await client.auth.admin.getUserById(row.owner_id)).data.user?.email ?? null : null
    return json(200, {
      ok: true,
      taggo: { ...code.data, owner_id: undefined, owner },
      recentScans: scans.count ?? 0,
      totalScans: (await client.from('taggo_scans').select('qr_code_id', { count: 'exact', head: true }).eq('qr_code_id', id)).count ?? 0,
      subscription: subscription.data ?? null,
    })
  }

  if (action === 'order') {
    if (!isUuid(id)) return json(400, { ok: false, error: 'invalid_request' })
    const [order, codes] = await Promise.all([
      client.from('orders').select('customer_id, stripe_payment_intent_id').eq('id', id).maybeSingle(),
      client.from('taggo_assignments').select('taggo:qr_codes(public_id)').eq('order_id', id),
    ])
    if (order.error || !order.data || codes.error) return unavailable()
    const row = order.data as { customer_id: string; stripe_payment_intent_id: string | null }
    const email = (await client.auth.admin.getUserById(row.customer_id)).data.user?.email ?? null
    return json(200, {
      ok: true,
      email,
      paymentReference: row.stripe_payment_intent_id,
      codes: (codes.data as unknown as { taggo: { public_id: string } | null }[]).flatMap((item) => (item.taggo ? [item.taggo.public_id] : [])),
    })
  }

  if (action === 'analytics') {
    const since = new Date(Date.now() - 30 * DAY).toISOString()
    const [scans, orders, users] = await Promise.all([
      client.from('taggo_scans').select('scanned_at').gt('scanned_at', since).limit(5000),
      client.from('orders').select('paid_at').gt('paid_at', since).limit(5000),
      client.from('profiles').select('created_at').gt('created_at', since).limit(5000),
    ])
    if (scans.error || orders.error || users.error) return unavailable()
    let google = null
    let googleError = false
    try {
      google = await googleReport()
    } catch {
      googleError = true
    }
    return json(200, {
      ok: true,
      scans: perDay((scans.data as { scanned_at: string }[]).map((row) => ({ at: row.scanned_at }))),
      orders: perDay((orders.data as { paid_at: string }[]).map((row) => ({ at: row.paid_at }))),
      signups: perDay((users.data as { created_at: string }[]).map((row) => ({ at: row.created_at }))),
      google,
      googleError,
    })
  }

  return null
}
