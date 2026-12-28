import type { SupabaseClient } from '@supabase/supabase-js'
import { dispatchTransactionalEmail, type EmailJob } from './emailDispatch.js'
import { createEmailProvider } from './emailProvider.js'
import { beginEmailEvent, finishEmailEvent } from './emailServer.js'
import type { ServerEnv } from './env.js'

/**
 * Envoi d'un e-mail métier : ne lève jamais (un e-mail ne doit pas annuler un
 * paiement) et journalise tout ce qui n'est pas parti, sans donnée personnelle.
 */
export async function sendEmail(client: SupabaseClient, env: ServerEnv, job: EmailJob): Promise<string> {
  try {
    const outcome = await dispatchTransactionalEmail(
      {
        beginEmail: (key, type, orderId, recipient) =>
          beginEmailEvent(client, { dedupeKey: key, emailType: type, orderId, recipient }),
        finishEmail: (key, status, detail) => finishEmailEvent(client, { dedupeKey: key, status, detail }),
        provider: createEmailProvider(env),
      },
      job,
    )
    if (outcome.status !== 'sent' && outcome.status !== 'duplicate') {
      console.warn(`[email] ${job.type} not sent: ${outcome.status}`)
    }
    return outcome.status
  } catch {
    console.warn(`[email] ${job.type} not sent: unexpected_error`)
    return 'send_failed'
  }
}
