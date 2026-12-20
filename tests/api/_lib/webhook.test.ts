import { describe, expect, it, vi } from 'vitest'
import { HANDLED_EVENT_TYPES, processStripeEvent, stripeWebhookHttpStatus, type OrderForPayment, type WebhookDeps } from '../../../api/_lib/webhook'
import type { StripeEvent } from '../../../api/_lib/types'

const ORDER_ID = '44444444-4444-4444-8444-444444444444'
const SESSION_ID = 'cs_test_123'

function order(overrides: Partial<OrderForPayment> = {}): OrderForPayment {
  return {
    id: ORDER_ID,
    status: 'pending',
    subtotalCents: 5000,
    currency: 'EUR',
    stripeCheckoutSessionId: SESSION_ID,
    stripePaymentIntentId: null,
    taggoQuantity: 2,
    ...overrides,
  }
}

function sessionEvent(overrides: Record<string, unknown> = {}, eventId = 'evt_1'): StripeEvent {
  return {
    id: eventId,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: SESSION_ID,
        amount_total: 5000,
        currency: 'eur',
        payment_status: 'paid',
        payment_intent: 'pi_test_1',
        metadata: { order_id: ORDER_ID },
        ...overrides,
      },
    },
  }
}

function deps(overrides: Partial<WebhookDeps> = {}) {
  return {
    beginEvent: vi.fn(async () => true),
    finishEvent: vi.fn(async () => undefined),
    findOrder: vi.fn(async () => order()),
    markOrderPaid: vi.fn(async () => undefined),
    reserveTaggos: vi.fn(async () => undefined),
    ...overrides,
  }
}

describe('Stripe webhook HTTP status', () => {
  it('demande un retry Stripe sur un échec technique ou d’attribution', () => {
    expect(stripeWebhookHttpStatus('failed')).toBe(500)
  })

  it('ne demande pas de retry pour un événement rejeté', () => {
    expect(stripeWebhookHttpStatus('rejected')).toBe(400)
  })

  it('confirme les événements traités ou ignorés', () => {
    expect(stripeWebhookHttpStatus('processed')).toBe(200)
    expect(stripeWebhookHttpStatus('ignored')).toBe(200)
  })
})

describe('processStripeEvent', () => {
  it('traite un paiement confirmé : paid + réservation des TAGGO', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent())

    expect(outcome).toEqual({ status: 'processed', orderId: ORDER_ID, paid: true })
    expect(context.markOrderPaid).toHaveBeenCalledWith({
      orderId: ORDER_ID,
      stripeSessionId: SESSION_ID,
      stripePaymentIntentId: 'pi_test_1',
      amountTotal: 5000,
      currency: 'EUR',
    })
    expect(context.reserveTaggos).toHaveBeenCalledWith(ORDER_ID, 2)
    expect(context.finishEvent).toHaveBeenCalledWith('evt_1', 'processed', null)
  })

  it('ignore un événement d’un autre type', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, {
      ...sessionEvent({}, 'evt_2'),
      type: 'checkout.session.expired',
    })

    expect(outcome).toEqual({ status: 'ignored', paid: false, detail: 'unhandled_event_type' })
    expect(context.beginEvent).not.toHaveBeenCalled()
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('ne traite que les deux événements de paiement attendus', () => {
    expect([...HANDLED_EVENT_TYPES]).toEqual([
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded',
    ])
  })

  it('traite aussi un paiement asynchrone confirmé', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, {
      ...sessionEvent({}, 'evt_3'),
      type: 'checkout.session.async_payment_succeeded',
    })

    expect(outcome.paid).toBe(true)
  })

  it('ne fait rien sur rejeu du même event_id', async () => {
    const context = deps({ beginEvent: vi.fn(async () => false) })
    const outcome = await processStripeEvent(context, sessionEvent())

    expect(outcome).toEqual({
      status: 'ignored',
      paid: false,
      orderId: ORDER_ID,
      detail: 'duplicate_event',
    })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
    expect(context.reserveTaggos).not.toHaveBeenCalled()
  })

  it('refuse un événement sans référence de commande', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent({ metadata: {} }, 'evt_4'))

    expect(outcome).toEqual({ status: 'rejected', paid: false, detail: 'missing_order_reference' })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('refuse une référence de commande qui n’est pas un UUID', async () => {
    const context = deps()
    const outcome = await processStripeEvent(
      context,
      sessionEvent({ metadata: { order_id: 'order-42' } }, 'evt_5'),
    )

    expect(outcome.status).toBe('rejected')
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('ignore une session non payée', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent({ payment_status: 'unpaid' }, 'evt_6'))

    expect(outcome).toEqual({ status: 'ignored', orderId: ORDER_ID, paid: false, detail: 'payment_not_completed' })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('refuse une commande inexistante', async () => {
    const context = deps({ findOrder: vi.fn(async () => null) })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_7'))

    expect(outcome).toEqual({ status: 'rejected', orderId: ORDER_ID, paid: false, detail: 'order_not_found' })
  })

  it('répare une commande déjà payée en revalidant Stripe puis en réservant les TAGGO', async () => {
    const context = deps({ findOrder: vi.fn(async () => order({ status: 'paid' })) })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_8'))

    expect(outcome).toEqual({ status: 'processed', orderId: ORDER_ID, paid: true })
    expect(context.markOrderPaid).toHaveBeenCalledWith({
      orderId: ORDER_ID,
      stripeSessionId: SESSION_ID,
      stripePaymentIntentId: 'pi_test_1',
      amountTotal: 5000,
      currency: 'EUR',
    })
    expect(context.reserveTaggos).toHaveBeenCalledWith(ORDER_ID, 2)
  })

  it('refuse un montant différent de celui de la commande', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent({ amount_total: 1 }, 'evt_9'))

    expect(outcome).toEqual({ status: 'rejected', orderId: ORDER_ID, paid: false, detail: 'amount_mismatch' })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
    expect(context.reserveTaggos).not.toHaveBeenCalled()
  })

  it('refuse un montant absent', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent({ amount_total: null }, 'evt_10'))

    expect(outcome).toEqual({ status: 'rejected', orderId: ORDER_ID, paid: false, detail: 'missing_amount' })
  })

  it('refuse une devise différente de celle de la commande', async () => {
    const context = deps()
    const outcome = await processStripeEvent(context, sessionEvent({ currency: 'usd' }, 'evt_11'))

    expect(outcome).toEqual({ status: 'rejected', orderId: ORDER_ID, paid: false, detail: 'currency_mismatch' })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('refuse une session Stripe qui ne correspond pas à la commande', async () => {
    const context = deps({
      findOrder: vi.fn(async () => order({ stripeCheckoutSessionId: 'cs_test_autre' })),
    })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_12'))

    expect(outcome).toEqual({ status: 'rejected', orderId: ORDER_ID, paid: false, detail: 'session_mismatch' })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
  })

  it('refuse un PaymentIntent différent de celui déjà enregistré', async () => {
    const context = deps({
      findOrder: vi.fn(async () => order({ stripePaymentIntentId: 'pi_original' })),
    })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_16'))

    expect(outcome).toEqual({
      status: 'rejected',
      orderId: ORDER_ID,
      paid: false,
      detail: 'payment_intent_mismatch',
    })
    expect(context.markOrderPaid).not.toHaveBeenCalled()
    expect(context.reserveTaggos).not.toHaveBeenCalled()
  })

  it('accepte une commande sans session encore rattachée', async () => {
    const context = deps({ findOrder: vi.fn(async () => order({ stripeCheckoutSessionId: null })) })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_13'))

    expect(outcome.paid).toBe(true)
  })

  it('conserve le paiement acquis si la réservation échoue', async () => {
    const context = deps({
      reserveTaggos: vi.fn(async () => {
        throw new Error('no_taggo_left')
      }),
    })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_14'))

    expect(outcome).toEqual({
      status: 'failed',
      orderId: ORDER_ID,
      paid: true,
      detail: 'paid_taggo_pending',
    })
    expect(context.finishEvent).toHaveBeenCalledWith('evt_14', 'failed', 'paid_taggo_pending')
  })

  it('journalise un échec inattendu sans masquer l’événement', async () => {
    const context = deps({
      markOrderPaid: vi.fn(async () => {
        throw new Error('db_down')
      }),
    })
    const outcome = await processStripeEvent(context, sessionEvent({}, 'evt_15'))

    expect(outcome).toEqual({
      status: 'failed',
      orderId: ORDER_ID,
      paid: false,
      detail: 'unexpected_error',
    })
    expect(context.finishEvent).toHaveBeenCalledWith('evt_15', 'failed', 'unexpected_error')
  })
})

describe('processStripeEvent : renouvellement annuel', () => {
  const QR_ID = '11111111-1111-4111-8111-111111111111'
  const OWNER_ID = '33333333-3333-4333-8333-333333333333'

  function renewalEvent(overrides: Record<string, unknown> = {}, metadata: Record<string, string> = {}, eventId = 'evt_r1'): StripeEvent {
    return {
      id: eventId,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_renewal',
          amount_total: 1000,
          currency: 'eur',
          payment_status: 'paid',
          payment_intent: 'pi_test_r',
          metadata: {
            kind: 'subscription_renewal',
            qr_id: QR_ID,
            owner_id: OWNER_ID,
            price_id: 'price_unit123',
            expected_amount_cents: '1000',
            ...metadata,
          },
          ...overrides,
        },
      },
    }
  }

  function renewalDeps(overrides: Partial<WebhookDeps> = {}) {
    return {
      ...deps(),
      applyRenewal: vi.fn(async () => ({ ok: true as const, alreadyApplied: false })),
      ...overrides,
    }
  }

  it('prolonge la période avec les faits vérifiés, sans toucher aux commandes', async () => {
    const context = renewalDeps()

    const outcome = await processStripeEvent(context, renewalEvent())

    expect(outcome).toEqual({ status: 'processed', paid: false })
    expect(context.applyRenewal).toHaveBeenCalledWith({
      qrId: QR_ID,
      ownerId: OWNER_ID,
      sessionId: 'cs_test_renewal',
      paymentIntentId: 'pi_test_r',
      priceId: 'price_unit123',
      amountCents: 1000,
      currency: 'EUR',
    })
    expect(context.findOrder).not.toHaveBeenCalled()
    expect(context.markOrderPaid).not.toHaveBeenCalled()
    expect(context.reserveTaggos).not.toHaveBeenCalled()
    expect(context.finishEvent).toHaveBeenCalledWith('evt_r1', 'processed', null)
  })

  it('ignore un événement déjà traité : aucun second renouvellement', async () => {
    const context = renewalDeps({ beginEvent: vi.fn(async () => false) })

    const outcome = await processStripeEvent(context, renewalEvent())

    expect(outcome.status).toBe('ignored')
    expect(context.applyRenewal).not.toHaveBeenCalled()
  })

  it('n’applique rien tant que le paiement n’est pas confirmé', async () => {
    const context = renewalDeps()

    const outcome = await processStripeEvent(context, renewalEvent({ payment_status: 'unpaid' }))

    expect(outcome.status).toBe('ignored')
    expect(context.applyRenewal).not.toHaveBeenCalled()
  })

  it('rejette un montant payé différent du montant attendu', async () => {
    const context = renewalDeps()

    const outcome = await processStripeEvent(context, renewalEvent({ amount_total: 1 }))

    expect(outcome).toMatchObject({ status: 'rejected', detail: 'amount_mismatch' })
    expect(context.applyRenewal).not.toHaveBeenCalled()
  })

  it('rejette une devise autre que EUR', async () => {
    const context = renewalDeps()

    const outcome = await processStripeEvent(context, renewalEvent({ currency: 'usd' }))

    expect(outcome).toMatchObject({ status: 'rejected', detail: 'currency_mismatch' })
    expect(context.applyRenewal).not.toHaveBeenCalled()
  })

  it('rejette des métadonnées incomplètes ou malformées', async () => {
    for (const metadata of [{ qr_id: 'pas-un-uuid' }, { owner_id: '' }, { price_id: 'prix' }, { expected_amount_cents: '-5' }]) {
      const context = renewalDeps()

      const outcome = await processStripeEvent(context, renewalEvent({}, metadata))

      expect(outcome, JSON.stringify(metadata)).toMatchObject({ status: 'rejected', detail: 'invalid_renewal_metadata' })
      expect(context.applyRenewal).not.toHaveBeenCalled()
    }
  })

  it('rejette un refus métier de la base (mauvais propriétaire)', async () => {
    const context = renewalDeps({ applyRenewal: vi.fn(async () => ({ ok: false as const, reason: 'not_owner' })) })

    const outcome = await processStripeEvent(context, renewalEvent())

    expect(outcome).toMatchObject({ status: 'rejected', detail: 'not_owner' })
    expect(stripeWebhookHttpStatus(outcome.status)).toBe(400)
  })

  it('reste réessayable par Stripe sur une erreur technique', async () => {
    const context = renewalDeps({ applyRenewal: vi.fn(async () => { throw new Error('db_down') }) })

    const outcome = await processStripeEvent(context, renewalEvent())

    expect(outcome.status).toBe('failed')
    expect(stripeWebhookHttpStatus(outcome.status)).toBe(500)
    expect(context.finishEvent).toHaveBeenCalledWith('evt_r1', 'failed', 'unexpected_error')
  })

  it('ne peut pas se faire passer pour une commande boutique', async () => {
    const context = renewalDeps()

    await processStripeEvent(context, renewalEvent({}, { order_id: ORDER_ID }))

    expect(context.markOrderPaid).not.toHaveBeenCalled()
    expect(context.applyRenewal).toHaveBeenCalledTimes(1)
  })
})
