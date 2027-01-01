import type { SupabaseClient } from '@supabase/supabase-js'
import { isUuid } from './catalogTypes.js'
import { json } from './http.js'
import type { ApiResponse } from './types.js'

/** Lectures détaillées de l'administration. L'appelant a déjà vérifié les droits. */

export const SETTING_KEYS = ['announcement', 'business', 'faq', 'legal_terms', 'legal_privacy', 'legal_notice', 'legal_cookies', 'legal_shipping']

const unavailable = () => json(503, { ok: false, error: 'unavailable' })
const DAY = 86_400_000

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
        banned: Boolean((user as { banned_until?: string }).banned_until && new Date((user as { banned_until?: string }).banned_until!) > new Date()),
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
    const [code, scans, subscription, profile] = await Promise.all([
      client.from('qr_codes').select('public_id, title, destination_url, lifecycle_status, owner_id, created_at').eq('id', id).maybeSingle(),
      client.from('taggo_scans').select('scanned_at', { count: 'exact' }).eq('qr_code_id', id).gt('scanned_at', new Date(Date.now() - 30 * DAY).toISOString()).limit(1000),
      client.from('subscriptions').select('status, ends_at').eq('qr_code_id', id).maybeSingle(),
      client.from('public_profiles').select('display_name, headline, bio, profile_url').eq('qr_code_id', id).maybeSingle(),
    ])
    if (code.error || !code.data) return unavailable()
    const row = code.data as { owner_id: string | null }
    const owner = row.owner_id ? (await client.auth.admin.getUserById(row.owner_id)).data.user?.email ?? null : null
    return json(200, {
      ok: true,
      taggo: { ...code.data, owner_id: undefined, owner },
      recentScans: scans.count ?? 0,
      blocked: Boolean((await client.from('taggo_blocks').select('qr_code_id').eq('qr_code_id', id).maybeSingle()).data),
      totalScans: (await client.from('taggo_scans').select('qr_code_id', { count: 'exact', head: true }).eq('qr_code_id', id)).count ?? 0,
      subscription: subscription.data ?? null,
      profile: profile.data ?? null,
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

  return null
}
