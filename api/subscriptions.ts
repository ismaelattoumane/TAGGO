import { resolveAction } from './_lib/http'
import type { ApiRequest, ApiResponse } from './_lib/types'
import { adapt } from './_lib/vercelAdapter'
import taggo from './_subscriptions/taggo'
import renew from './_subscriptions/renew'
import autoRenew from './_subscriptions/auto-renew'

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  switch (resolveAction(req, 'subscriptions')) {
    case 'taggo':
      return taggo(req)
    case 'renew':
      return renew(req)
    case 'auto-renew':
      return autoRenew(req)
    default:
      return { status: 404, body: { ok: false, error: 'not_found' } }
  }
}

// Corps brut indispensable à la signature du webhook Stripe : voir _lib/vercelAdapter.ts.
export const config = { api: { bodyParser: false } }

export default adapt(handler)
