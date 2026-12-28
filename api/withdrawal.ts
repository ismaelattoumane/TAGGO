import { createHash } from 'node:crypto'
import { validateWithdrawal, type WithdrawalValues } from '../src/features/withdrawal/withdrawalForm.js'
import { isServerDatabaseConfigured, readServerEnv } from './_lib/env.js'
import { getHeader, json, jsonBody } from './_lib/http.js'
import { createServerSupabase } from './_lib/supabaseAdmin.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'
import { notifyOperator, sendAcknowledgement, type WithdrawalRow } from './_lib/withdrawal.js'

/**
 * POST /api/withdrawal — déclaration de rétractation, sans compte.
 *
 * La déclaration est ENREGISTRÉE avant tout envoi : elle reste acquise même si
 * l'e-mail échoue. La commande n'est pas vérifiée ici : une déclaration n'est
 * jamais refusée pour une référence mal saisie, elle est traitée à la main.
 */
export async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
    return { status: 405, body: { ok: false }, headers: { allow: 'POST' } }
  }
  if (!getHeader(req, 'content-type')?.startsWith('application/json')) {
    return json(415, { ok: false, error: 'unsupported_media_type' })
  }

  const body = (jsonBody(req) ?? {}) as Record<string, unknown>
  const read = (field: string) => (typeof body[field] === 'string' ? (body[field] as string).trim() : '')
  const values: WithdrawalValues = {
    fullName: read('fullName'),
    email: read('email'),
    orderReference: read('orderReference'),
    details: read('details'),
  }
  const errors = validateWithdrawal(values)
  if (Object.keys(errors).length > 0) return json(400, { ok: false, error: 'invalid_form', errors })

  const env = readServerEnv()
  if (!isServerDatabaseConfigured(env)) return json(503, { ok: false, error: 'withdrawal_unavailable' })

  const ip = getHeader(req, 'x-real-ip') ?? getHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const client = createServerSupabase(env)
  const { data, error } = await client.rpc('record_withdrawal', {
    p_full_name: values.fullName,
    p_email: values.email,
    p_order_reference: values.orderReference,
    p_details: values.details,
    p_origin_hash: createHash('sha256').update(`${env.supabaseServiceRoleKey}:${ip}`).digest('hex'),
  })
  if (error) return json(503, { ok: false, error: 'withdrawal_unavailable' })

  // Au-delà du seuil, la fonction SQL renvoie une ligne vide.
  const row = data as WithdrawalRow | null
  if (!row?.id) return json(429, { ok: false, error: 'too_many_requests' })

  const acknowledged = await sendAcknowledgement(client, env, row)
  await notifyOperator(env, row)

  return json(200, { ok: true, id: row.id, receivedAt: row.created_at, acknowledged })
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
