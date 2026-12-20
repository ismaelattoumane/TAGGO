import { isRenewalConfigured, isServerDatabaseConfigured, readServerEnv } from '../_lib/env.js'
import { json, resolveAppUrl } from '../_lib/http.js'
import { createServerSupabase, extractBearerToken, resolveAuthenticatedUser } from '../_lib/supabaseAdmin.js'
import { createStripeGateway } from '../_lib/stripeGateway.js'
import { startTaggoRenewal, type SubscriptionFailureReason } from '../_lib/subscriptionServer.js'
import type { ApiRequest, ApiResponse } from '../_lib/types.js'

/**
 * POST /api/subscriptions/renew?qr_id=…
 *
 * Démarre le paiement du renouvellement annuel d'un TAGGO : renvoie l'adresse
 * d'une page de paiement Stripe.
 *
 * CE QUE CETTE ROUTE NE FAIT PAS :
 *   - elle ne déclare JAMAIS un paiement réussi ;
 *   - elle ne modifie aucun statut ;
 *   - elle ne prolonge AUCUNE date.
 *
 * La période n'est prolongée que par le webhook Stripe signé, une fois le
 * paiement confirmé. Le montant vient du Price Stripe configuré côté serveur ;
 * le navigateur n'envoie qu'un `qr_id`.
 */

const STATUS_BY_FAILURE: Record<SubscriptionFailureReason, number> = {
  invalid_request: 400,
  unauthenticated: 401,
  not_owner: 403,
  subscription_unavailable: 503,
  no_valid_subscription: 409,
  renewal_unavailable: 503,
}

const FAILURE_MESSAGE: Record<SubscriptionFailureReason, string> = {
  invalid_request: 'Demande invalide.',
  unauthenticated: 'Authentification requise.',
  not_owner: 'TAGGO introuvable dans votre compte.',
  subscription_unavailable: 'Abonnements temporairement indisponibles.',
  no_valid_subscription: 'Aucun renouvellement à effectuer.',
  renewal_unavailable: 'Le renouvellement n’est pas encore disponible.',
}

export default async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'POST').toUpperCase() !== 'POST') {
    return { status: 405, body: { ok: false }, headers: { allow: 'POST' } }
  }

  const env = readServerEnv()
  if (!isServerDatabaseConfigured(env)) {
    return json(STATUS_BY_FAILURE.subscription_unavailable, {
      ok: false,
      code: 'subscription_unavailable',
      message: FAILURE_MESSAGE.subscription_unavailable,
    })
  }

  // Sans Price Stripe configuré, aucune session n'est créée.
  if (!isRenewalConfigured(env)) {
    return json(STATUS_BY_FAILURE.renewal_unavailable, {
      ok: false,
      code: 'renewal_unavailable',
      message: FAILURE_MESSAGE.renewal_unavailable,
    })
  }

  let supabase
  let stripe
  try {
    supabase = createServerSupabase(env)
    stripe = createStripeGateway(env.stripeSecretKey as string)
  } catch {
    return json(STATUS_BY_FAILURE.subscription_unavailable, {
      ok: false,
      code: 'subscription_unavailable',
      message: FAILURE_MESSAGE.subscription_unavailable,
    })
  }

  const token = extractBearerToken(req.headers?.authorization)
  const user = await resolveAuthenticatedUser(supabase, token)
  if (!user) {
    return json(STATUS_BY_FAILURE.unauthenticated, {
      ok: false,
      code: 'unauthenticated',
      message: FAILURE_MESSAGE.unauthenticated,
    })
  }

  const qrId = typeof req.query?.qr_id === 'string' ? req.query.qr_id.trim() : ''
  const outcome = await startTaggoRenewal(
    { client: supabase, stripe, priceId: env.stripeRenewalPriceId, appUrl: resolveAppUrl(req, env.appUrl) },
    { qrId, ownerId: user.id },
  )

  if (outcome.ok) {
    return json(200, { ok: true, checkoutUrl: outcome.checkoutUrl })
  }

  const failed = outcome as { ok: false; reason: keyof typeof STATUS_BY_FAILURE }
  return json(STATUS_BY_FAILURE[failed.reason], {
    ok: false,
    code: failed.reason,
    message: FAILURE_MESSAGE[failed.reason],
  })
}