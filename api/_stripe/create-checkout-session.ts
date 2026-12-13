import { isServerDatabaseConfigured, isStripeConfigured, readServerEnv } from '../_lib/env.js'
import { createSupabaseCatalogLookup } from '../_lib/catalogServer.js'
import { createCheckoutSession, checkoutResponse } from '../_lib/checkout.js'
import { attachStripeSession, createShopOrder } from '../_lib/orderServer.js'
import { createServerSupabase, createUserSupabase, extractBearerToken, resolveAuthenticatedUser } from '../_lib/supabaseAdmin.js'
import { createStripeGateway } from '../_lib/stripeGateway.js'
import { jsonBody, resolveAppUrl } from '../_lib/http.js'
import { failure, failureFromError } from '../_lib/errors.js'
import type { ApiRequest, ApiResponse } from '../_lib/types.js'

/**
 * POST /api/stripe/create-checkout-session
 *
 * Authentifié par le JWT Supabase transmis par le navigateur : l'identité n'est
 * jamais déduite du corps de la requête.
 */
export default async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'POST').toUpperCase() !== 'POST') {
    return failure('invalid_request')
  }

  const env = readServerEnv()
  if (!isStripeConfigured(env)) return failure('stripe_unavailable')
  if (!isServerDatabaseConfigured(env)) return failure('stripe_unavailable')

  let supabase
  try {
    supabase = createServerSupabase(env)
  } catch {
    return failure('stripe_unavailable')
  }

  const token = extractBearerToken(req.headers?.authorization)
  const user = await resolveAuthenticatedUser(supabase, token)
  if (!user) return failure('unauthenticated')

  let userSupabase
  try {
    userSupabase = createUserSupabase(env, token as string)
  } catch {
    return failure('stripe_unavailable')
  }

  let stripe
  try {
    stripe = createStripeGateway(env.stripeSecretKey as string)
  } catch {
    // Clé live refusée volontairement à ce stade (étape 9 = mode test).
    return failure('stripe_unavailable')
  }

  const appUrl = resolveAppUrl(req, env.appUrl)
  let outcome: Awaited<ReturnType<typeof createCheckoutSession>>
  try {
    outcome = await createCheckoutSession(
      {
        createOrder: (orderInput) => createShopOrder(userSupabase, orderInput),
        attachStripeSession: (orderId, sessionId) => attachStripeSession(supabase, orderId, sessionId, user.id),
        stripe,
        catalog: createSupabaseCatalogLookup(supabase),
        successUrl: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${appUrl}/checkout/cancel?session_id={CHECKOUT_SESSION_ID}`,
      },
      { body: jsonBody(req), userId: user.id },
    )
  } catch (error) {
    return failureFromError(error, 'stripe/create-checkout-session')
  }

  return checkoutResponse(outcome)
}
