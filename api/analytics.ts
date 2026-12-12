import { resolveAction } from './_lib/http'
import type { ApiRequest, ApiResponse } from './_lib/types'
import { adapt } from './_lib/vercelAdapter'
import scan from './_analytics/scan'
import taggo from './_analytics/taggo'

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  switch (resolveAction(req, 'analytics')) {
    case 'scan':
      return scan(req)
    case 'taggo':
      return taggo(req)
    default:
      return { status: 404, body: { ok: false, error: 'not_found' } }
  }
}

// Corps brut indispensable à la signature du webhook Stripe : voir _lib/vercelAdapter.ts.
export const config = { api: { bodyParser: false } }

export default adapt(handler)
