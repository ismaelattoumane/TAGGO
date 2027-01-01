import type { SupabaseClient } from '@supabase/supabase-js'
import { isUuid } from './catalogTypes.js'
import { json } from './http.js'
import type { ApiResponse } from './types.js'

export const REPORT_REASONS = ['phishing', 'offensive', 'illegal', 'privacy', 'other']
const unavailable = () => json(503, { ok: false, error: 'unavailable' })

export async function moderationRead(client: SupabaseClient, action: string): Promise<ApiResponse | null> {
  if (action === 'reports') {
    const { data, error } = await client.from('link_reports').select('id, created_at, code, reason, message, resolved_at').order('created_at', { ascending: false }).limit(300)
    if (error) return unavailable()
    const codes = [...new Set((data as { code: string }[]).map((row) => row.code))]
    const found = await client.from('qr_codes').select('id, public_id, destination_url').in('public_id', codes)
    const byCode = new Map(((found.data ?? []) as { id: string; public_id: string; destination_url: string | null }[]).map((row) => [row.public_id, row]))
    return json(200, {
      ok: true,
      reports: (data as { code: string }[]).map((row) => ({ ...row, taggoId: byCode.get(row.code)?.id ?? null, destination: byCode.get(row.code)?.destination_url ?? null })),
    })
  }
  if (action === 'audit') {
    const { data, error } = await client.from('admin_audit').select('id, created_at, action, details').order('id', { ascending: false }).limit(300)
    return error ? unavailable() : json(200, { ok: true, entries: data })
  }
  return null
}

export async function moderationWrite(
  client: SupabaseClient,
  action: string,
  body: Record<string, unknown>,
  adminId: string,
): Promise<ApiResponse | null> {
  if (action === 'report') {
    if (typeof body.id !== 'string' || !isUuid(body.id) || typeof body.resolved !== 'boolean') return json(400, { ok: false, error: 'invalid_request' })
    const { error } = await client.from('link_reports').update({ resolved_at: body.resolved ? new Date().toISOString() : null }).eq('id', body.id)
    return error ? unavailable() : json(200, { ok: true })
  }

  if (action === 'ban') {
    const { userId, banned } = body
    if (typeof userId !== 'string' || !isUuid(userId) || typeof banned !== 'boolean') return json(400, { ok: false, error: 'invalid_request' })
    // Un administrateur ne peut pas être bloqué, pour ne jamais s'enfermer dehors.
    const admin = await client.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle()
    if (userId === adminId || admin.data) return json(409, { ok: false, error: 'cannot_ban_admin' })

    const { error } = await client.auth.admin.updateUserById(userId, { ban_duration: banned ? '87600h' : 'none' })
    if (error) return unavailable()

    // Ses pages publiques suivent le compte. Les suspensions d'une autre origine restent.
    const codes = await client.from('qr_codes').select('id').eq('owner_id', userId)
    const ids = ((codes.data ?? []) as { id: string }[]).map((row) => row.id)
    if (codes.error) return unavailable()
    if (ids.length > 0) {
      const change = banned
        ? await client.from('taggo_blocks').upsert(ids.map((id) => ({ qr_code_id: id, reason: 'ban' })), { onConflict: 'qr_code_id', ignoreDuplicates: true })
        : await client.from('taggo_blocks').delete().eq('reason', 'ban').in('qr_code_id', ids)
      if (change.error) return unavailable()
    }
    return json(200, { ok: true })
  }
  return null
}
