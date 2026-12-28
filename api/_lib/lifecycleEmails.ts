import type { SupabaseClient } from '@supabase/supabase-js'
import { renderEmail } from '../../src/emails/index.js'
import { buildDashboardUrl, buildWelcomeJob } from './emailTriggers.js'
import { sendEmail } from './emailSend.js'
import type { ServerEnv } from './env.js'

/**
 * E-mails liés au cycle de vie : abonnement (renouvelé, bientôt expiré, expiré)
 * et bienvenue. La déduplication (`email_events`) garantit un seul envoi par
 * période d'abonnement et par compte.
 */

type SubscriptionType = 'SUBSCRIPTION_EXPIRING' | 'SUBSCRIPTION_EXPIRED' | 'SUBSCRIPTION_RENEWED'

type SubscriptionRow = { id: string; qr_code_id: string; ends_at: string }

const DAY_MS = 86_400_000
/** La fenêtre de renouvellement ouvre 30 jours avant l'échéance. */
const EXPIRING_DAYS = 30
/** Rattrapage : une exécution manquée n'oublie personne. */
const CATCH_UP_DAYS = 7
const MAX_PER_RUN = 100

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(iso))

async function confirmedEmail(client: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await client.auth.admin.getUserById(userId)
  if (error || !data.user?.email_confirmed_at) return null
  return data.user.email ?? null
}

async function firstName(client: SupabaseClient, userId: string): Promise<string> {
  const { data } = await client.from('profiles').select('first_name, display_name').eq('id', userId).maybeSingle()
  const row = data as { first_name: string | null; display_name: string | null } | null
  // Sans prénom connu : « Salut à toi », jamais un prénom inventé.
  return (row?.first_name || row?.display_name || 'à toi').trim().split(/\s+/)[0]!
}

export async function sendSubscriptionEmail(
  client: SupabaseClient,
  env: ServerEnv,
  appUrl: string,
  type: SubscriptionType,
  subscription: { qrId: string; endsAt: string | null; reference: string },
): Promise<string> {
  const { data } = await client.from('qr_codes').select('public_id, owner_id').eq('id', subscription.qrId).maybeSingle()
  const taggo = data as { public_id: string; owner_id: string | null } | null
  if (!taggo?.owner_id) return 'skipped'
  const to = await confirmedEmail(client, taggo.owner_id)
  if (!to) return 'skipped'
  const name = await firstName(client, taggo.owner_id)

  return sendEmail(client, env, {
    type,
    reference: subscription.reference,
    to,
    render: () =>
      renderEmail({
        type,
        data: {
          to,
          firstName: name,
          taggoPublicId: taggo.public_id,
          endsAtLabel: subscription.endsAt ? dateLabel(subscription.endsAt) : null,
          dashboardUrl: `${buildDashboardUrl(appUrl)}/qr/${subscription.qrId}`,
        },
      }),
  })
}

async function subscriptionsEndingBetween(client: SupabaseClient, from: Date, to: Date): Promise<SubscriptionRow[]> {
  const { data, error } = await client
    .from('subscriptions')
    .select('id, qr_code_id, ends_at')
    .not('qr_code_id', 'is', null)
    .gt('ends_at', from.toISOString())
    .lte('ends_at', to.toISOString())
    .order('ends_at')
    .limit(MAX_PER_RUN)
  if (error) throw new Error('subscription_query_failed')
  return (data ?? []) as SubscriptionRow[]
}

export async function sendScheduledEmails(
  client: SupabaseClient,
  env: ServerEnv,
  appUrl: string,
  now = new Date(),
): Promise<{ sent: number }> {
  let sent = 0
  const count = (status: string) => {
    if (status === 'sent') sent += 1
  }
  const shift = (days: number) => new Date(now.getTime() + days * DAY_MS)

  const windows: [SubscriptionType, Date, Date][] = [
    ['SUBSCRIPTION_EXPIRING', now, shift(EXPIRING_DAYS)],
    ['SUBSCRIPTION_EXPIRED', shift(-CATCH_UP_DAYS), now],
  ]
  for (const [type, from, to] of windows) {
    for (const row of await subscriptionsEndingBetween(client, from, to)) {
      count(
        await sendSubscriptionEmail(client, env, appUrl, type, {
          qrId: row.qr_code_id,
          endsAt: row.ends_at,
          reference: `${row.id}:${row.ends_at}`,
        }),
      )
    }
  }

  const { data, error } = await client
    .from('profiles')
    .select('id')
    .gt('created_at', shift(-CATCH_UP_DAYS).toISOString())
    .order('created_at')
    .limit(MAX_PER_RUN)
  if (error) throw new Error('profile_query_failed')

  const base = appUrl.replace(/\/+$/, '')
  for (const { id } of (data ?? []) as { id: string }[]) {
    const email = await confirmedEmail(client, id)
    if (!email) continue
    count(
      await sendEmail(
        client,
        env,
        buildWelcomeJob({
          email,
          firstName: await firstName(client, id),
          accountReference: id,
          collectionUrl: `${base}/shop`,
          howItWorksUrl: `${base}/about`,
          dashboardUrl: buildDashboardUrl(base),
          promo: null,
        }),
      ),
    )
  }

  return { sent }
}
