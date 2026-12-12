import type { IncomingMessage, ServerResponse } from 'node:http'
import { MAX_RAW_BODY_BYTES } from './limits.js'
import type { ApiRequest, ApiResponse } from './types.js'

/**
 * Adaptateur Vercel (runtime Node.js).
 *
 * Les handlers de TAGGO sont écrits « purs » : `(req) => Promise<ApiResponse>`.
 * Vercel, lui, appelle `handler(req, res)` et IGNORE la valeur retournée : sans
 * adaptateur, la réponse n'est jamais écrite et la requête finit en timeout.
 *
 * Corps brut : chaque point d'entrée exporte `config = { api: { bodyParser: false } }`.
 * Vercel ne touche donc pas au flux ; l'adaptateur le lit lui-même, sans le
 * modifier, et le transmet tel quel (chaîne UTF-8). C'est indispensable à la
 * vérification de la signature du webhook Stripe. Les routes JSON continuent de
 * fonctionner : `jsonBody()` sait parser une chaîne.
 */

export type ApiHandler = (req: ApiRequest) => Promise<ApiResponse>
export type NodeHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>

class PayloadTooLargeError extends Error {}

function readStream(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    let done = false

    req.on('data', (chunk: Buffer | string) => {
      if (done) return
      const buffer = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
      size += buffer.length
      if (size > MAX_RAW_BODY_BYTES) {
        done = true
        chunks.length = 0
        reject(new PayloadTooLargeError('payload_too_large'))
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (!done) resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', (error) => {
      if (!done) reject(error)
    })
  })
}

function parseQuery(url: string): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {}
  for (const [key, value] of new URL(url, 'http://localhost').searchParams) {
    const current = query[key]
    if (current === undefined) query[key] = value
    else query[key] = Array.isArray(current) ? [...current, value] : [current, value]
  }
  return query
}

function send(res: ServerResponse, method: string, out: ApiResponse): void {
  const headers = { ...out.headers }
  const hasContentType = Object.keys(headers).some((name) => name.toLowerCase() === 'content-type')

  let payload = ''
  if (typeof out.body === 'string') {
    payload = out.body
  } else if (out.body !== undefined && out.body !== null) {
    payload = JSON.stringify(out.body)
    if (!hasContentType) headers['content-type'] = 'application/json; charset=utf-8'
  }

  res.statusCode = out.status
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
  res.setHeader('content-length', Buffer.byteLength(payload))
  res.end(method === 'HEAD' ? undefined : payload)
}

function sendError(res: ServerResponse, status: number, error: string): void {
  if (res.headersSent) {
    res.end()
    return
  }
  const payload = JSON.stringify({ ok: false, error })
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', Buffer.byteLength(payload))
  res.end(payload)
}

export function adapt(handler: ApiHandler): NodeHandler {
  return async (nodeReq, res) => {
    const method = (nodeReq.method ?? 'GET').toUpperCase()
    const url = nodeReq.url ?? '/'

    try {
      // Si la plateforme a déjà consommé et parsé le corps, on le reprend tel
      // quel (le flux est épuisé) ; sinon on lit le flux brut.
      const preParsed = (nodeReq as { body?: unknown }).body
      let body: unknown = preParsed
      if (body === undefined && method !== 'GET' && method !== 'HEAD') {
        const raw = await readStream(nodeReq)
        body = raw === '' ? undefined : raw
      }

      const apiReq: ApiRequest = {
        method,
        url,
        headers: nodeReq.headers,
        body,
        query: parseQuery(url),
      }

      send(res, method, await handler(apiReq))
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        nodeReq.resume()
        sendError(res, 413, 'payload_too_large')
        return
      }
      // Jamais le message d'erreur au client : il pourrait contenir des détails internes.
      console.error('[api] unhandled error', error instanceof Error ? error.name : 'unknown')
      sendError(res, 500, 'internal_error')
    }
  }
}
