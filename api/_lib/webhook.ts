import { isUuid } from './catalogTypes.js'
import { RENEWAL_SESSION_KIND, type StripeCheckoutSessionLike, type StripeEvent } from './types.js'

/**
 * ÉTAPE 9 — Traitement du webhook Stripe (serveur uniquement).
 *
 * Séquence pour `checkout.session.completed` / `async_payment_succeeded` :
 *  1. idempotence : l'event_id est inséré atomiquement ; les événements réussis
 *     restent bloqués, tandis que les événements échoués peuvent être repris ;
 *  2. l'événement est dans la liste traitée ;
 *  3. la session est réellement payée (`payment_status = paid`) ;
 *  4. `metadata.order_id` est présent et valide ;
 *  5. la commande existe ;
 *  6. montant et devise correspondent à la commande ;
 *  7. `pending -> paid` via RPC serveur ;
 *  8. réservation + assignation des TAGGO (une unité par exemplaire vendu).
 *
 * Un montant ou une devise incohérent ne passe JAMAIS la commande à `paid`.
 */

export const HANDLED_EVENT_TYPES = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
] as const

export type StripeEventStatus = 'processed' | 'ignored' | 'failed' | 'rejected'

export type OrderForPayment = {
  id: string
  status: string
  subtotalCents: number | null
  currency: string | null
  stripeCheckoutSessionId: string | null
  stripePaymentIntentId: string | null
  taggoQuantity: number
}

export type RenewalApplication = {
  qrId: string
  ownerId: string
  sessionId: string
  paymentIntentId: string | null
  priceId: string
  amountCents: number
  currency: string
}

export type RenewalApplyResult =
  | { ok: true; alreadyApplied: boolean }
  | { ok: false; reason: string }

export type WebhookDeps = {
  /** Insertion atomique ; retourne true pour un nouvel événement ou une reprise autorisée. */
  beginEvent(eventId: string, eventType: string, orderId: string | null): Promise<boolean>
  finishEvent(eventId: string, status: StripeEventStatus, detail?: string | null): Promise<void>
  findOrder(orderId: string): Promise<OrderForPayment | null>
  /** Valide le paiement et la session côté SQL, y compris si la commande est déjà paid. */
  markOrderPaid(input: {
    orderId: string
    stripeSessionId: string
    stripePaymentIntentId: string | null
    amountTotal: number
    currency: string
  }): Promise<void>
  /** Réservation + assignation des TAGGO (idempotent côté SQL). */
  reserveTaggos(orderId: string, quantity: number): Promise<void>
  /** Renouvellement annuel payé : prolonge la période (atomique et idempotent côté SQL). */
  applyRenewal?(input: RenewalApplication): Promise<RenewalApplyResult>
}

export function stripeWebhookHttpStatus(status: StripeEventStatus): number {
  if (status === 'rejected') return 400
  if (status === 'failed') return 500
  return 200
}

export type WebhookOutcome = {
  status: StripeEventStatus
  orderId?: string
  detail?: string
  /** `true` si Stripe confirme le paiement, y compris lors d'un rejeu de réparation. */
  paid: boolean
}

export async function processStripeEvent(
  deps: WebhookDeps,
  event: StripeEvent,
): Promise<WebhookOutcome> {
  if (!(HANDLED_EVENT_TYPES as readonly string[]).includes(event.type)) {
    return { status: 'ignored', paid: false, detail: 'unhandled_event_type' }
  }

  const session = event.data.object as unknown as StripeCheckoutSessionLike

  if (session.metadata?.kind === RENEWAL_SESSION_KIND) {
    return processRenewalEvent(deps, event, session)
  }

  const orderId = session.metadata?.order_id ?? null
  const validOrderId = orderId && isUuid(orderId) ? orderId : null

  const firstTime = await deps.beginEvent(event.id, event.type, validOrderId)
  if (!firstTime) {
    // Rejeu Stripe : déjà traité, aucune seconde effet de bord.
    return { status: 'ignored', paid: false, orderId: validOrderId ?? undefined, detail: 'duplicate_event' }
  }

  try {
    return await handleCheckoutSession(deps, event, session, validOrderId)
  } catch {
    await deps.finishEvent(event.id, 'failed', 'unexpected_error')
    return { status: 'failed', paid: false, orderId: validOrderId ?? undefined, detail: 'unexpected_error' }
  }
}

async function handleCheckoutSession(
  deps: WebhookDeps,
  event: StripeEvent,
  session: StripeCheckoutSessionLike,
  orderId: string | null,
): Promise<WebhookOutcome> {
  if (!orderId) {
    await deps.finishEvent(event.id, 'rejected', 'missing_order_reference')
    return { status: 'rejected', paid: false, detail: 'missing_order_reference' }
  }

  if (session.payment_status !== 'paid') {
    await deps.finishEvent(event.id, 'ignored', 'payment_not_completed', )
    return { status: 'ignored', orderId, paid: false, detail: 'payment_not_completed' }
  }

  const order = await deps.findOrder(orderId)
  if (!order) {
    await deps.finishEvent(event.id, 'rejected', 'order_not_found')
    return { status: 'rejected', orderId, paid: false, detail: 'order_not_found' }
  }

  if (typeof session.amount_total !== 'number') {
    await deps.finishEvent(event.id, 'rejected', 'missing_amount')
    return { status: 'rejected', orderId, paid: false, detail: 'missing_amount' }
  }

  if (order.subtotalCents === null || session.amount_total !== order.subtotalCents) {
    await deps.finishEvent(event.id, 'rejected', 'amount_mismatch')
    return { status: 'rejected', orderId, paid: false, detail: 'amount_mismatch' }
  }

  const sessionCurrency = (session.currency ?? '').toUpperCase()
  const orderCurrency = (order.currency ?? '').toUpperCase()
  if (sessionCurrency !== orderCurrency || sessionCurrency !== 'EUR') {
    await deps.finishEvent(event.id, 'rejected', 'currency_mismatch')
    return { status: 'rejected', orderId, paid: false, detail: 'currency_mismatch' }
  }

  if (
    order.stripeCheckoutSessionId &&
    order.stripeCheckoutSessionId !== session.id
  ) {
    await deps.finishEvent(event.id, 'rejected', 'session_mismatch')
    return { status: 'rejected', orderId, paid: false, detail: 'session_mismatch' }
  }

  const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null
  if (order.stripePaymentIntentId && order.stripePaymentIntentId !== paymentIntentId) {
    await deps.finishEvent(event.id, 'rejected', 'payment_intent_mismatch')
    return { status: 'rejected', orderId, paid: false, detail: 'payment_intent_mismatch' }
  }

  // La RPC valide aussi montant/devise/session/PaymentIntent si la commande est déjà payée.
  // Cela permet de réparer l'attribution sans accepter une autre session Stripe.
  await deps.markOrderPaid({
    orderId,
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    amountTotal: session.amount_total,
    currency: sessionCurrency,
  })

  // Paiement confirmé : attribution d'un TAGGO par exemplaire vendu.
  const quantity = Math.max(order.taggoQuantity, 1)
  try {
    await deps.reserveTaggos(orderId, quantity)
  } catch {
    // Le paiement reste acquis. Le statut failed déclenche un retry Stripe et
    // begin_stripe_event autorise la reprise de cet événement.
    await deps.finishEvent(event.id, 'failed', 'paid_taggo_pending')
    return { status: 'failed', orderId, paid: true, detail: 'paid_taggo_pending' }
  }

  await deps.finishEvent(event.id, 'processed', null)
  return { status: 'processed', orderId, paid: true }
}

/**
 * Paiement du renouvellement annuel d'un TAGGO.
 *
 * Les métadonnées de la session sont signées par Stripe : elles viennent de la
 * création de la session côté serveur. Montant, devise, propriétaire et TAGGO
 * sont revérifiés ; la prolongation elle-même est faite par une fonction SQL
 * atomique et idempotente (une session ne prolonge qu'une fois).
 */
async function processRenewalEvent(
  deps: WebhookDeps,
  event: StripeEvent,
  session: StripeCheckoutSessionLike,
): Promise<WebhookOutcome> {
  const firstTime = await deps.beginEvent(event.id, event.type, null)
  if (!firstTime) {
    return { status: 'ignored', paid: false, detail: 'duplicate_event' }
  }

  try {
    if (session.payment_status !== 'paid') {
      await deps.finishEvent(event.id, 'ignored', 'payment_not_completed')
      return { status: 'ignored', paid: false, detail: 'payment_not_completed' }
    }

    const metadata = session.metadata ?? {}
    const qrId = metadata.qr_id ?? ''
    const ownerId = metadata.owner_id ?? ''
    const priceId = metadata.price_id ?? ''
    const expected = Number(metadata.expected_amount_cents)

    if (
      !isUuid(qrId) ||
      !isUuid(ownerId) ||
      !/^price_[A-Za-z0-9]+$/.test(priceId) ||
      !Number.isInteger(expected) ||
      expected <= 0
    ) {
      await deps.finishEvent(event.id, 'rejected', 'invalid_renewal_metadata')
      return { status: 'rejected', paid: false, detail: 'invalid_renewal_metadata' }
    }

    if (typeof session.amount_total !== 'number' || session.amount_total !== expected) {
      await deps.finishEvent(event.id, 'rejected', 'amount_mismatch')
      return { status: 'rejected', paid: false, detail: 'amount_mismatch' }
    }

    if ((session.currency ?? '').toUpperCase() !== 'EUR') {
      await deps.finishEvent(event.id, 'rejected', 'currency_mismatch')
      return { status: 'rejected', paid: false, detail: 'currency_mismatch' }
    }

    // Sans application possible, l'événement reste réessayable côté Stripe.
    if (!deps.applyRenewal) throw new Error('renewal_handler_missing')

    const result = await deps.applyRenewal({
      qrId,
      ownerId,
      sessionId: session.id,
      paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      priceId,
      amountCents: expected,
      currency: 'EUR',
    })

    if (!result.ok) {
      await deps.finishEvent(event.id, 'rejected', result.reason)
      return { status: 'rejected', paid: false, detail: result.reason }
    }

    await deps.finishEvent(event.id, 'processed', result.alreadyApplied ? 'renewal_already_applied' : null)
    return { status: 'processed', paid: false }
  } catch {
    await deps.finishEvent(event.id, 'failed', 'unexpected_error')
    return { status: 'failed', paid: false, detail: 'unexpected_error' }
  }
}
