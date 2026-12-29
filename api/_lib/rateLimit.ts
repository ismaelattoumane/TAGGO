import { createHash } from 'node:crypto'
import { readServerEnv } from './env.js'
import { getHeader } from './http.js'
import { createServerSupabase } from './supabaseAdmin.js'
import type { ApiRequest } from './types.js'

/**
 * `false` seulement si la base confirme le dépassement. En cas de panne on laisse
 * passer : la limite ne doit pas empêcher un paiement légitime.
 */
export async function allowRequest(req: ApiRequest, bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const env = readServerEnv()
    const ip = getHeader(req, 'x-real-ip')
    if (!ip || !env.supabaseUrl || !env.supabaseServiceRoleKey) return true
    const { data } = await createServerSupabase(env).rpc('register_rate_limit_hit', {
      p_bucket: bucket,
      p_key_hash: createHash('sha256').update(`${env.supabaseServiceRoleKey}:${ip}`).digest('hex'),
      p_max: max,
      p_window_seconds: windowSeconds,
    })
    return data !== false
  } catch {
    return true
  }
}
