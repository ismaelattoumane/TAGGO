import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readServerEnv } from '../../../api/_lib/env'
import { handleRefundEvent } from '../../../api/_lib/refunds'

const env = readServerEnv({ EMAIL_PROVIDER_NAME: 'memory' })
const event = (type: string, refunded: boolean) => ({ id: 'evt_1', type, data: { object: { payment_intent: 'pi_1', refunded } } })

describe('remboursements et litiges', () => {
  it('suspend seulement après un remboursement total', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null })
    const client = { rpc } as unknown as SupabaseClient
    expect((await handleRefundEvent(client, env, event('charge.refunded', true))).blocked).toBe(2)
    await handleRefundEvent(client, env, event('charge.refunded', false))
    await handleRefundEvent(client, env, event('charge.dispute.created', false))
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('échoue pour que Stripe rejoue si la base refuse', async () => {
    const client = { rpc: async () => ({ data: null, error: {} }) } as unknown as SupabaseClient
    await expect(handleRefundEvent(client, env, event('charge.refunded', true))).rejects.toThrow()
  })
})
