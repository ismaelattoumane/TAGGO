import { createHash } from 'node:crypto'
import { isServerDatabaseConfigured, readServerEnv } from './_lib/env.js'
import { getHeader, json } from './_lib/http.js'
import { createServerSupabase } from './_lib/supabaseAdmin.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'

/**
 * GET /api/catalog — ce que l'administration peut changer et que tout visiteur voit.
 *
 * Mis en cache 30 s par le réseau de Vercel, puis revalidé par son empreinte
 * (`ETag`) : tant que rien ne change, la réponse est un 304 sans contenu.
 */
const CACHE = 'public, max-age=0, s-maxage=30, stale-while-revalidate=300'

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') return json(405, { ok: false })
  const env = readServerEnv()
  if (!isServerDatabaseConfigured(env)) return json(503, { ok: false })

  const client = createServerSupabase(env)
  const [products, variants, settings] = await Promise.all([
    client.from('products').select('slug, name, short_description, description, status').order('slug'),
    client.from('product_variants').select('id, price_cents, available').order('id'),
    client.from('site_settings').select('key, value'),
  ])
  if (products.error || variants.error) return json(503, { ok: false })

  const body = {
    ok: true,
    products: products.data,
    variants: variants.data,
    // Réglages publiés par l'administration : tous destinés à être affichés.
    settings: Object.fromEntries(((settings.data ?? []) as { key: string; value: string }[]).map((row) => [row.key, row.value])),
  }
  const etag = `"${createHash('sha256').update(JSON.stringify(body)).digest('base64url').slice(0, 22)}"`
  const headers = { 'cache-control': CACHE, etag }

  if (getHeader(req, 'if-none-match') === etag) return { status: 304, body: null, headers }
  return { status: 200, body, headers }
}

export default adapt(handler)
