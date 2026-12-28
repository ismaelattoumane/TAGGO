import { readServerEnv, type ServerEnv } from './env.js'
import { createMemoryEmailProvider, DisabledEmailProvider } from '../../src/emails/provider.js'
import type { EmailProvider, EmailSendRequest, EmailSendResult } from '../../src/emails/emailTypes.js'

/**
 * Provider d'e-mails côté serveur : Resend, via son API HTTP (aucune dépendance).
 *
 * Variables SERVEUR (jamais `VITE_*`) : `EMAIL_PROVIDER_API_KEY` (ou
 * `RESEND_API_KEY`), `EMAIL_PROVIDER_NAME=resend` et, en option, `EMAIL_FROM`.
 */

export const DEFAULT_EMAIL_FROM = 'TAGGO <noreply@taggo.space>'
const RESEND_URL = 'https://api.resend.com/emails'
const SEND_TIMEOUT_MS = 8000

export type ResendMessage = EmailSendRequest & { replyTo?: string }

export class ResendEmailProvider implements EmailProvider {
  readonly name = 'resend'

  private readonly apiKey: string
  private readonly from: string

  constructor(apiKey: string, from: string) {
    this.apiKey = apiKey
    this.from = from
  }

  async send(message: ResendMessage): Promise<EmailSendResult> {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
        'idempotency-key': message.idempotencyKey,
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    })

    if (!response.ok) {
      // Seul le code HTTP est journalisé : ni clé, ni destinataire, ni contenu.
      console.error(`[email] resend refused the message: HTTP ${response.status}`)
      throw new Error('email_send_failed')
    }

    const body = (await response.json().catch(() => null)) as { id?: string } | null
    return { delivered: true, provider: this.name, providerMessageId: body?.id ?? null }
  }
}

export function createEmailProvider(env: ServerEnv = readServerEnv()): EmailProvider {
  if (env.emailProviderName === 'memory') return createMemoryEmailProvider()

  // Un nom inconnu ou une clé absente ne doit jamais faire croire à un envoi.
  if (env.emailProviderName === 'resend' && env.emailProviderApiKey) {
    return new ResendEmailProvider(env.emailProviderApiKey, env.emailFrom || DEFAULT_EMAIL_FROM)
  }

  return new DisabledEmailProvider()
}
