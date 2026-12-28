import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendScheduledEmails } from '../../../api/_lib/lifecycleEmails'
import { handler as notify } from '../../../api/orders/notify'
import { readServerEnv } from '../../../api/_lib/env'

const now = new Date('2027-01-15T08:00:00Z')

function fakeClient(confirmed: boolean) {
  const keys = new Set<string>()
  const query = (rows: unknown[]) => {
    const q: Record<string, unknown> = {}
    let soonOnly = false
    for (const method of ['select', 'not', 'order', 'eq', 'lte']) q[method] = () => q
    q.gt = (column: string, value: string) => {
      soonOnly = column === 'ends_at' && value === now.toISOString()
      return q
    }
    q.limit = () => Promise.resolve({ data: soonOnly || !rows.length ? rows : [], error: null })
    q.maybeSingle = () => Promise.resolve({ data: { public_id: 'TGG-ABC1234', owner_id: 'u1', first_name: 'Alex' }, error: null })
    return q
  }
  return {
    from: (table: string) =>
      query(table === 'subscriptions' ? [{ id: 's1', qr_code_id: 'q1', ends_at: '2027-02-01T00:00:00Z' }] : []),
    auth: {
      admin: {
        getUserById: async () => ({
          data: { user: { email: 'a@example.com', email_confirmed_at: confirmed ? 'x' : null } },
          error: null,
        }),
      },
    },
    rpc: async (name: string, args: { p_dedupe_key: string }) => {
      if (name !== 'begin_email_event') return { data: null, error: null }
      const fresh = !keys.has(args.p_dedupe_key)
      keys.add(args.p_dedupe_key)
      return { data: fresh, error: null }
    },
  } as unknown as SupabaseClient
}

describe('e-mails planifiés', () => {
  const env = readServerEnv({ EMAIL_PROVIDER_NAME: 'memory' })

  it('prévient une seule fois par période d’abonnement', async () => {
    const client = fakeClient(true)
    expect((await sendScheduledEmails(client, env, 'https://taggo.test', now)).sent).toBe(1)
    expect((await sendScheduledEmails(client, env, 'https://taggo.test', now)).sent).toBe(0)
  })

  it('n’écrit pas à une adresse non confirmée', async () => {
    expect((await sendScheduledEmails(fakeClient(false), env, 'https://taggo.test', now)).sent).toBe(0)
  })
})

describe('POST /api/orders/notify', () => {
  it('refuse sans le secret', async () => {
    vi.stubEnv('CRON_SECRET', 'secret-de-test')
    const response = await notify({ method: 'POST', headers: { authorization: 'Bearer faux' }, body: '{}' })
    expect(response.status).toBe(401)
    vi.unstubAllEnvs()
  })
})
