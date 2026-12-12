import { resolveAction } from './_lib/http'
import type { ApiRequest, ApiResponse } from './_lib/types'
import { adapt } from './_lib/vercelAdapter'
import stripeConfig from './_stripe/config'
import createCheckoutSession from './_stripe/create-checkout-session'
import webhook from './_stripe/webhook'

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
