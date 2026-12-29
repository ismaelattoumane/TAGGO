import Stripe from 'stripe'
import { assertTestModeKey } from './env.js'
import { WEBHOOK_TOLERANCE_SECONDS } from './limits.js'
import type {
  StripeCheckoutSessionInput,
  StripeCheckoutSessionOutput,
  StripeEvent,
  StripeGateway,
  StripeRenewalSessionInput,
} from './types.js'
import { RENEWAL_SESSION_KIND } from './types.js'

/**
 * ÉTAPE 9 — passerelle Stripe (serveur uniquement).
 *
 * Le SDK n'est importé que par les fonctions `/api` : il n'entre jamais dans le
 * bundle navigateur (rien sous `src/` ne l'importe). Aucune Checkout Session
 * n'est créée avec une clé secrète depuis le frontend.
 *
 * La clé de webhook est passée à chaque appel : aucun état global mutable.
 */
export function createStripeGateway(secretKey: string): StripeGateway {
  assertTestModeKey(secretKey)
  const stripe = new Stripe(secretKey)

  return {
    async createCheckoutSession(input: StripeCheckoutSessionInput): Promise<StripeCheckoutSessionOutput> {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        client_reference_id: input.orderId,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        locale: 'fr',
        // Sans adresse, une commande payée ne peut pas être expédiée.
        shipping_address_collection: { allowed_countries: ['FR'] },
        // Montants issus EXCLUSIVEMENT du catalogue serveur.
        line_items: input.lines.map((line) => ({
          quantity: line.quantity,
          price_data: {
            currency: line.currency.toLowerCase(),
            unit_amount: line.unitAmountCents,
            product_data: {
              name: line.name,
              ...(line.description ? { description: line.description.slice(0, 500) } : {}),
            },
          },
        })),
        // Metadata interne minimale : aucune donnée personnelle.
        metadata: { order_id: input.orderId },
        payment_intent_data: { metadata: { order_id: input.orderId } },
      })

      if (!session.url) throw new Error('stripe_session_without_url')

      return { id: session.id, url: session.url }
    },

    async createRenewalCheckoutSession(input: StripeRenewalSessionInput): Promise<StripeCheckoutSessionOutput> {
      // Le montant vient de Stripe, jamais du code ni du navigateur.
      const price = await stripe.prices.retrieve(input.priceId)
      if (
        !price.active ||
        price.type !== 'one_time' ||
        price.currency !== 'eur' ||
        typeof price.unit_amount !== 'number' ||
        price.unit_amount <= 0
      ) {
        throw new Error('renewal_price_invalid')
      }

      // Signées par le webhook : le montant attendu est comparé au montant payé.
      const metadata = {
        kind: RENEWAL_SESSION_KIND,
        qr_id: input.qrId,
        owner_id: input.ownerId,
        price_id: input.priceId,
        expected_amount_cents: String(price.unit_amount),
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        client_reference_id: input.qrId,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        locale: 'fr',
        line_items: [{ price: input.priceId, quantity: 1 }],
        metadata,
        payment_intent_data: { metadata },
      })

      if (!session.url) throw new Error('stripe_session_without_url')

      return { id: session.id, url: session.url }
    },

    constructWebhookEvent(rawBody: string, signature: string, webhookSecret: string): StripeEvent {
      const event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
        WEBHOOK_TOLERANCE_SECONDS,
      )

      return {
        id: event.id,
        type: event.type,
        data: { object: event.data.object as unknown as Record<string, unknown> },
      }
    },
  }
}
/** Adresse de livraison saisie sur la page de paiement Stripe (non stockée par TAGGO). */
export async function retrieveShippingAddress(secretKey: string, sessionId: string): Promise<string | null> {
  assertTestModeKey(secretKey)
  const session = (await new Stripe(secretKey).checkout.sessions.retrieve(sessionId)) as unknown as {
    shipping_details?: ShippingDetails | null
    collected_information?: { shipping_details?: ShippingDetails | null } | null
  }
  const details = session.collected_information?.shipping_details ?? session.shipping_details
  const address = details?.address
  if (!address) return null
  return [details.name, address.line1, address.line2, `${address.postal_code ?? ''} ${address.city ?? ''}`, address.country]
    .filter((line) => line && line.trim())
    .join('\n')
}

type ShippingDetails = { name?: string | null; address?: Record<string, string | null> | null }
