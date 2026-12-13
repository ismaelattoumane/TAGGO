import type { ApiResponse } from './types.js'
import {
  PAYMENT_ERROR_MESSAGES,
  type PaymentError,
  type PaymentErrorCode,
} from '../../src/features/payments/paymentTypes.js'

/**
 * ÉTAPE 9 — Erreurs serveur.
 *
 * Aucune stack trace, aucun secret, aucun détail Supabase/Stripe n'est renvoyé
 * au navigateur : uniquement un code interne et un message affichable en français.
 */

export function paymentError(code: PaymentErrorCode): PaymentError {
  return { code, message: PAYMENT_ERROR_MESSAGES[code] }
}

export function errorResponse(code: PaymentErrorCode, status: number): ApiResponse {
  return { status, body: { ok: false, ...paymentError(code) } }
}

export const STATUS_BY_CODE: Record<PaymentErrorCode, number> = {
  unauthenticated: 401,
  empty_cart: 400,
  invalid_item: 400,
  invalid_quantity: 400,
  variant_not_found: 404,
  variant_unavailable: 409,
  price_unavailable: 503,
  invalid_currency: 400,
  invalid_order: 400,
  order_not_found: 404,
  session_not_found: 404,
  stripe_unavailable: 503,
  stripe_error: 502,
  invalid_signature: 400,
  invalid_request: 400,
  server_error: 500,
}

export function failure(code: PaymentErrorCode): ApiResponse {
  return errorResponse(code, STATUS_BY_CODE[code])
}

/**
 * Traduit une exception inattendue en réponse propre. Les fonctions SQL lèvent des
 * exceptions dont le message EST un code de paiement (`variant_not_found`, …) : on le
 * restitue tel quel. Tout le reste devient `server_error`, et le détail n'est écrit que
 * dans les logs serveur (jamais renvoyé au navigateur).
 */
export function failureFromError(error: unknown, scope: string): ApiResponse {
  const message = error instanceof Error ? error.message : ''
  console.error(`[${scope}] échec`, message.slice(0, 300) || 'erreur inconnue')
  if (Object.hasOwn(STATUS_BY_CODE, message)) return failure(message as PaymentErrorCode)
  return failure('server_error')
}
