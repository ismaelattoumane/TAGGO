import { resolveAction } from './_lib/http.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'
import scan from './_analytics/scan.js'
import taggo from './_analytics/taggo.js'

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
