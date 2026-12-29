import type { SupabaseClient } from '@supabase/supabase-js'
import { BUSINESS } from '../../src/config/business.js'
import { createEmailProvider } from './emailProvider.js'
import type { ServerEnv } from './env.js'

export const REFUND_EVENT_TYPES = ['charge.refunded', 'charge.dispute.created']

type ChargeLike = { payment_intent?: unknown; refunded?: unknown }

/**
 * Remboursement TOTAL : les TAGGO de la commande sont suspendus. Remboursement
 * partiel ou litige : l'exploitant est prévenu et décide.
 */
export async function handleRefundEvent(
  client: SupabaseClient,
  env: ServerEnv,
  event: { id: string; type: string; data: { object: unknown } },
): Promise<{ blocked: number }> {
  const charge = event.data.object as ChargeLike
  const paymentIntent = typeof charge.payment_intent === 'string' ? charge.payment_intent : ''
  let blocked = 0
  if (event.type === 'charge.refunded' && charge.refunded === true && paymentIntent) {
    const { data, error } = await client.rpc('block_taggos_for_refund', { p_payment_intent: paymentIntent })
    // L'erreur remonte : Stripe rejouera l'événement. L'opération est idempotente.
    if (error) throw new Error('refund_block_failed')
    blocked = Number(data ?? 0)
  }

  const label = event.type === 'charge.dispute.created' ? 'Litige ouvert' : charge.refunded ? 'Remboursement total' : 'Remboursement partiel'
  const text = `${label}.\nPaiement Stripe : ${paymentIntent || 'inconnu'}\nTAGGO suspendus : ${blocked}\nVérifiez la commande dans Stripe (un renouvellement remboursé est à traiter à la main).`
  try {
    await createEmailProvider(env).send({
      to: BUSINESS.supportEmail,
      subject: `[Stripe] ${label}`,
      text,
      html: `<pre>${text.replace(/</g, '&lt;')}</pre>`,
      idempotencyKey: `REFUND:${event.id}`,
    })
  } catch {
    console.warn('[email] refund notice not sent')
  }
  return { blocked }
}
