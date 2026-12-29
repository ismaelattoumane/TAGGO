import { isServerDatabaseConfigured, isStripeConfigured, readServerEnv } from '../_lib/env.js'
import { getHeader, json, readRawBody, resolveAppUrl } from '../_lib/http.js'
import { failure } from '../_lib/errors.js'
import { createServerSupabase } from '../_lib/supabaseAdmin.js'
import { createStripeGateway } from '../_lib/stripeGateway.js'
import { applyPaidRenewal } from '../_lib/subscriptionServer.js'
import { beginStripeEvent, finishStripeEvent, findOrderForPayment, markOrderPaid, reserveTaggos } from '../_lib/orderServer.js'
import { processStripeEvent, stripeWebhookHttpStatus } from '../_lib/webhook.js'
import { buildOrderConfirmedJob, buildDashboardUrl } from '../_lib/emailTriggers.js'
import { handleRefundEvent, REFUND_EVENT_TYPES } from '../_lib/refunds.js'
import { loadOrderEmailContext } from '../_lib/orderEmailContext.js'
import { sendEmail } from '../_lib/emailSend.js'
import { sendSubscriptionEmail } from '../_lib/lifecycleEmails.js'
import { RENEWAL_SESSION_KIND } from '../_lib/types.js'
import type { ApiRequest, ApiResponse } from '../_lib/types.js'

/**
 * POST /api/stripe/webhook
 *
 * SÉCURITÉ :
 * - le corps BRUT est lu tel quel (aucun `JSON.parse` avant vérification) ;
 * - la signature `stripe-signature` est vérifiée avec `STRIPE_WEBHOOK_SECRET` ;
 * - toute requête invalide est rejetée en 400 sans détail ;
 * - l'idempotence est assurée par une contrainte UNIQUE côté SQL ;
 * - la transition `pending -> paid` n'est possible que via cette RPC serveur.
 */
export default async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'POST').toUpperCase() !== 'POST') {
    return failure('invalid_request')
  }

  const env = readServerEnv()
  if (!isStripeConfigured(env)) return failure('stripe_unavailable')
  if (!isServerDatabaseConfigured(env)) return failure('stripe_unavailable')

  const signature = getHeader(req, 'stripe-signature')
  if (!signature) return failure('invalid_signature')

  const rawBody = await readRawBody(req)

  let event
  try {
    const stripe = createStripeGateway(env.stripeSecretKey as string)
    event = stripe.constructWebhookEvent(rawBody, signature, env.stripeWebhookSecret as string)
  } catch {
    return failure('invalid_signature')
  }

  let supabase
  try {
    supabase = createServerSupabase(env)
  } catch {
    return failure('stripe_unavailable')
  }

  if (REFUND_EVENT_TYPES.includes(event.type)) {
    try {
      // Sans registre d'événements : la suspension est idempotente, l'avis aussi.
      return json(200, { ok: true, ...(await handleRefundEvent(supabase, env, event)) })
    } catch {
      return json(500, { ok: false, error: 'refund_processing_failed' })
    }
  }

  let outcome: Awaited<ReturnType<typeof processStripeEvent>>
  try {
    outcome = await processStripeEvent(
      {
        beginEvent: (eventId, eventType, orderId) => beginStripeEvent(supabase, eventId, eventType, orderId),
        finishEvent: (eventId, status, detail) => finishStripeEvent(supabase, eventId, status, detail),
        findOrder: (orderId) => findOrderForPayment(supabase, orderId),
        markOrderPaid: (input) => markOrderPaid(supabase, input),
        reserveTaggos: (orderId, quantity) => reserveTaggos(supabase, orderId, quantity),
        applyRenewal: (input) => applyPaidRenewal(supabase, input),
      },
      event,
    )
  } catch {
    // Toute erreur non gérée doit rester retryable côté Stripe.
    return json(500, { received: false, status: 'failed', detail: 'webhook_processing_failed' })
  }

  // Étape 10 — Email transactionnel « commande confirmée ».
  //
  // - déclenché uniquement après confirmation du paiement ET attribution
  //   complète des TAGGO ; un rejeu réparé peut donc compléter un email manqué ;
  // - jamais déclenché par le frontend : le navigateur ne peut pas appeler
  //   cette couche ;
  // - idempotent : la clé `ORDER_CONFIRMED:<orderId>` est réservée par une
  //   insertion atomique, donc un webhook rejoué n'envoie pas un second email ;
  // - non bloquant pour le paiement : un échec d'email ne change jamais la
  //   réponse envoyée à Stripe.
  // Sans `APP_URL`, l'adresse du déploiement qui reçoit le webhook est utilisée :
  // un e-mail n'est jamais abandonné en silence.
  const appUrl = resolveAppUrl(req, env.appUrl)

  if (outcome.status === 'processed' && outcome.paid && outcome.orderId) {
    try {
      const context = await loadOrderEmailContext(supabase, outcome.orderId, buildDashboardUrl(appUrl))

      // Pas de contexte exploitable (email absent, montant inconnu…) : aucun
      // email n'est inventé, rien n'est envoyé.
      if (context) await sendEmail(supabase, env, buildOrderConfirmedJob(context))
      else console.warn('[email] ORDER_CONFIRMED not sent: missing_order_context')
    } catch {
      // Le paiement est acquis : l'email ne doit jamais faire échouer le webhook.
      console.warn('[email] ORDER_CONFIRMED not sent: context_error')
    }
  }

  const session = event.data.object as { id?: string; metadata?: Record<string, string> | null }
  if (outcome.status === 'processed' && session.metadata?.kind === RENEWAL_SESSION_KIND && session.id) {
    try {
      await sendSubscriptionEmail(supabase, env, appUrl, 'SUBSCRIPTION_RENEWED', {
        qrId: session.metadata.qr_id ?? '',
        endsAt: null,
        reference: session.id,
      })
    } catch {
      console.warn('[email] SUBSCRIPTION_RENEWED not sent: context_error')
    }
  }

  const httpStatus = stripeWebhookHttpStatus(outcome.status)
  if (httpStatus !== 200) {
    return json(httpStatus, { received: true, status: outcome.status, detail: outcome.detail })
  }

  return json(200, { received: true, status: outcome.status })
}