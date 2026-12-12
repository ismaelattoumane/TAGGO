import { resolveAction } from './_lib/http.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'
import taggo from './_subscriptions/taggo.js'
import renew from './_subscriptions/renew.js'
import autoRenew from './_subscriptions/auto-renew.js'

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
