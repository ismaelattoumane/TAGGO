import { describe, expect, it, vi } from 'vitest'

// Une fonction SQL `returns public.qr_codes` qui refuse sans erreur arrive par
// PostgREST sous forme d'un objet dont toutes les colonnes sont nulles.
const NULL_ROW = { id: null, public_id: null, owner_id: null, title: null, status: null }

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: async () => ({ data: NULL_ROW, error: null }) },
}))

import { SupabaseQrRepository } from './SupabaseQrRepository'

describe('SupabaseQrRepository : refus silencieux des RPC', () => {
  it('activate renvoie null quand l’activation est refusée', async () => {
    expect(await new SupabaseQrRepository().activate('TGG-TEST001', 'autre')).toBeNull()
  })

  it('transition renvoie null quand la transition est refusée', async () => {
    expect(await new SupabaseQrRepository().transition('qr-1', 'active', 'autre')).toBeNull()
  })
})
