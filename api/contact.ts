import { createHash } from 'node:crypto'
import { BUSINESS } from '../src/config/business.js'
import { validateContactForm, type ContactFormValues } from '../src/features/contact/contactForm.js'
import { createEmailProvider, type ResendMessage } from './_lib/emailProvider.js'
import { isServerDatabaseConfigured, readServerEnv } from './_lib/env.js'
import { getHeader, json, jsonBody } from './_lib/http.js'
import { createServerSupabase } from './_lib/supabaseAdmin.js'
import type { ApiRequest, ApiResponse } from './_lib/types.js'
import { adapt } from './_lib/vercelAdapter.js'

/**
 * POST /api/contact — formulaire de contact public.
 *
 * Rien n'est stocké du message : il est transmis par e-mail à l'adresse de
 * support. Seule une empreinte de l'adresse IP est gardée (24 h au plus) pour
 * limiter les abus. Sans base ou sans fournisseur d'e-mails, la demande est
 * refusée : on n'annonce jamais un envoi qui n'a pas eu lieu.
 */

const FIELDS = ['name', 'email', 'subject', 'orderReference', 'message'] as const

function readValues(body: unknown): ContactFormValues {
  const source = (body ?? {}) as Record<string, unknown>
  return Object.fromEntries(
    FIELDS.map((field) => [field, typeof source[field] === 'string' ? source[field] : '']),
  ) as ContactFormValues
}

const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ').trim()

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function handler(req: ApiRequest): Promise<ApiResponse> {
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
    return { status: 405, body: { ok: false }, headers: { allow: 'POST' } }
  }
  // JSON exigé : un formulaire posté depuis un autre site ne peut pas l'envoyer.
  if (!getHeader(req, 'content-type')?.startsWith('application/json')) {
    return json(415, { ok: false, error: 'unsupported_media_type' })
  }

  const body = jsonBody(req)
  // Champ piège, invisible à l'écran : seuls les robots le remplissent.
  if ((body as { website?: unknown } | null)?.website) return json(200, { ok: true })

  const values = readValues(body)
  const errors = validateContactForm(values)
  if (Object.keys(errors).length > 0) return json(400, { ok: false, error: 'invalid_form', errors })

  const env = readServerEnv()
  const provider = createEmailProvider(env)
  if (!isServerDatabaseConfigured(env) || provider.name === 'disabled') {
    return json(503, { ok: false, error: 'contact_unavailable' })
  }

  // Sur Vercel, `x-real-ip` est posé par la plateforme, pas par le visiteur.
  const ip = getHeader(req, 'x-real-ip') ?? getHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const keyHash = createHash('sha256').update(`${env.supabaseServiceRoleKey}:${ip}`).digest('hex')

  const limit = (await createServerSupabase(env).rpc('register_contact_attempt', {
    p_key_hash: keyHash,
  })) as { data: boolean | null; error: unknown }
  if (limit.error) return json(503, { ok: false, error: 'contact_unavailable' })
  if (limit.data !== true) return json(429, { ok: false, error: 'too_many_requests' })

  const reference = oneLine(values.orderReference)
  const subject = `[Contact] ${oneLine(values.subject)}${reference ? ` — commande ${reference}` : ''}`
  const text = [
    `Nom : ${oneLine(values.name)}`,
    `E-mail : ${values.email.trim()}`,
    reference ? `Référence de commande : ${reference}` : null,
    '',
    values.message.trim(),
  ]
    .filter((line) => line !== null)
    .join('\n')

  const message: ResendMessage = {
    to: BUSINESS.supportEmail,
    replyTo: values.email.trim(),
    subject,
    text,
    html: `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(text)}</pre>`,
    idempotencyKey: `CONTACT:${createHash('sha256').update(`${keyHash}:${text}`).digest('hex')}`,
  }

  try {
    await provider.send(message)
  } catch {
    return json(502, { ok: false, error: 'send_failed' })
  }
  return json(200, { ok: true })
}

export const config = { api: { bodyParser: false } }

export default adapt(handler)
