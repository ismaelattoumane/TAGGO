import { adapt } from '../_lib/vercelAdapter.js'
import { timingSafeEqual } from 'node:crypto'
import { readServerEnv, isServerDatabaseConfigured } from '../_lib/env.js'
import { getHeader, json } from '../_lib/http.js'
import { createServerSupabase } from '../_lib/supabaseAdmin.js'
import { reserveTaggos } from '../_lib/orderServer.js'
import { dispatchTransactionalEmail } from '../_lib/emailDispatch.js'
import { beginEmailEvent, finishEmailEvent } from '../_lib/emailServer.js'
import { createEmailProvider } from '../_lib/emailProvider.js'
import { buildOrderConfirmedJob, buildDashboardUrl } from '../_lib/emailTriggers.js'
import { loadOrderEmailContext } from '../_lib/orderEmailContext.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ApiRequest, ApiResponse } from '../_lib/types.js'

type PendingOrder = {
  order_id: string
  taggo_quantity: number
}

function hasValidCronAuthorization(header: string | null, secret: string): boolean {
  if (!header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/**
 * GET /api/cron/reconcile-paid-orders
 *
 * Tâche interne Vercel : répare les commandes payées qui n'ont pas encore reçu
 * tous leurs TAGGO. Le secret CRON_SECRET est obligatoire et la RPC SQL ne
 * retourne que les commandes réellement sous-équipées.
 */
export async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
    return json(405, { ok: false, error: 'method_not_allowed' })
  }

  const env = readServerEnv()
  if (!env.cronSecret) {
    return json(503, { ok: false, error: 'cron_not_configured' })
  }

  if (!hasValidCronAuthorization(getHeader(req, 'authorization'), env.cronSecret)) {
    return json(401, { ok: false, error: 'unauthorized' })
  }

  if (!isServerDatabaseConfigured(env)) {
    return json(503, { ok: false, error: 'database_unavailable' })
  }

  let supabase: SupabaseClient
  try {
    supabase = createServerSupabase(env)
  } catch {
    return json(503, { ok: false, error: 'database_unavailable' })
  }

  const result = (await supabase.rpc('list_paid_orders_pending_taggos', {
    p_limit: 100,
  })) as { data: PendingOrder[] | null; error: { message: string } | null }

  if (result.error || !result.data) {
    return json(500, { ok: false, error: 'reconciliation_query_failed' })
  }

  let recovered = 0
  let failed = 0

  for (const order of result.data) {
    try {
      await reserveTaggos(supabase, order.order_id, order.taggo_quantity)

      // La confirmation peut avoir été différée avec l'attribution. La clé
      // d'idempotence empêche tout second email si le webhook l'a déjà envoyé.
      if (env.appUrl) {
        try {
          const context = await loadOrderEmailContext(
            supabase,
            order.order_id,
            buildDashboardUrl(env.appUrl),
          )
          if (context) {
            await dispatchTransactionalEmail(
              {
                beginEmail: (key, type, orderId, recipient) =>
                  beginEmailEvent(supabase, { dedupeKey: key, emailType: type, orderId, recipient }),
                finishEmail: (key, status, detail) =>
                  finishEmailEvent(supabase, { dedupeKey: key, status, detail }),
                provider: createEmailProvider(env),
              },
              buildOrderConfirmedJob(context),
            )
          }
        } catch {
          // L'email ne doit jamais annuler une réparation d'affectation réussie.
        }
      }
      recovered += 1
    } catch {
      // Le paiement reste acquis. La prochaine exécution reprendra cette commande.
      failed += 1
    }
  }

  return json(200, {
    ok: true,
    scanned: result.data.length,
    recovered,
    failed,
  })
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
