import { allowRequest } from './_lib/rateLimit.js'
import { resolveAction } from './_lib/http.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'
import stripeConfig from './_stripe/config.js'
import createCheckoutSession from './_stripe/create-checkout-session.js'
import webhook from './_stripe/webhook.js'

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  switch (resolveAction(req, 'stripe')) {
    case 'config':
      return stripeConfig(req)
    case 'create-checkout-session':
      return (await allowRequest(req, 'checkout', 10, 600))
        ? createCheckoutSession(req)
        : { status: 429, body: { ok: false, error: 'too_many_requests' } }
    case 'webhook':
      return webhook(req)
    default:
      return { status: 404, body: { ok: false, error: 'not_found' } }
  }
}

// Corps brut indispensable à la signature du webhook Stripe : voir _lib/vercelAdapter.ts.
export const config = { api: { bodyParser: false } }

export default adapt(handler)
