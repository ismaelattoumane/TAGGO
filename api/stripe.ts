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
      return createCheckoutSession(req)
    case 'webhook':
      return webhook(req)
    default:
      return { status: 404, body: { ok: false, error: 'not_found' } }
  }
}

// Corps brut indispensable à la signature du webhook Stripe : voir _lib/vercelAdapter.ts.
export const config = { api: { bodyParser: false } }

export default adapt(handler)
