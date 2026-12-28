import type { SupabaseClient } from '@supabase/supabase-js'
import { BUSINESS } from '../../src/config/business.js'
import { createEmailProvider } from './emailProvider.js'
import type { ServerEnv } from './env.js'

export type WithdrawalRow = {
  id: string
  created_at: string
  full_name: string
  email: string
  order_reference: string
  details: string
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function withdrawalDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Paris' })
    .format(new Date(iso))
}

/** Contenu de la déclaration, avec date et heure (exigés sur l'accusé de réception). */
function declaration(row: WithdrawalRow): string {
  return [
    `Déclaration reçue le ${withdrawalDate(row.created_at)} (heure de Paris)`,
    `Numéro d'enregistrement : ${row.id}`,
    `Nom et prénom : ${row.full_name}`,
    `E-mail : ${row.email}`,
    `Contrat concerné : ${row.order_reference}`,
    `Précisions : ${row.details || 'aucune'}`,
  ].join('\n')
}

async function send(env: ServerEnv, to: string, subject: string, text: string, key: string): Promise<boolean> {
  try {
    const result = await createEmailProvider(env).send({
      to,
      subject,
      text,
      html: `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(text)}</pre>`,
      idempotencyKey: key,
    })
    return result.delivered
  } catch {
    console.warn('[email] withdrawal message not sent')
    return false
  }
}

/** Accusé de réception au client. La date d'envoi n'est notée qu'en cas de succès. */
export async function sendAcknowledgement(client: SupabaseClient, env: ServerEnv, row: WithdrawalRow): Promise<boolean> {
  const sent = await send(
    env,
    row.email,
    'Accusé de réception de votre rétractation TAGGO',
    `Nous avons bien reçu votre déclaration de rétractation.\n\n${declaration(row)}\n\nConservez ce message. Pour toute question : ${BUSINESS.supportEmail}.`,
    `WITHDRAWAL_ACK:${row.id}`,
  )
  if (sent) {
    await client.from('withdrawal_requests').update({ ack_sent_at: new Date().toISOString() }).eq('id', row.id)
  }
  return sent
}

export async function notifyOperator(env: ServerEnv, row: WithdrawalRow): Promise<void> {
  await send(
    env,
    BUSINESS.supportEmail,
    `[Rétractation] ${row.order_reference}`,
    `Une rétractation est à traiter (remboursement sous 14 jours au plus, à vérifier selon les CGV).\n\n${declaration(row)}`,
    `WITHDRAWAL_NOTICE:${row.id}`,
  )
}

/** Rattrapage par la tâche planifiée des accusés qui ne sont pas partis. */
export async function resendMissingAcknowledgements(client: SupabaseClient, env: ServerEnv): Promise<number> {
  const { data, error } = await client
    .from('withdrawal_requests')
    .select('id, created_at, full_name, email, order_reference, details')
    .is('ack_sent_at', null)
    .order('created_at')
    .limit(50)
  if (error) throw new Error('withdrawal_query_failed')
  let sent = 0
  for (const row of (data ?? []) as WithdrawalRow[]) {
    if (await sendAcknowledgement(client, env, row)) sent += 1
  }
  return sent
}
