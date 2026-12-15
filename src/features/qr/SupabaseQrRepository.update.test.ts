import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: { table: string; update?: Record<string, unknown>; rpc?: [string, Record<string, unknown>] }[] = []
const ROW = {
  id: 'qr-1',
  public_id: 'TGG-TEST001',
  owner_id: 'owner-1',
  title: 'Ancien titre',
  description: null,
  destination_url: 'https://example.test/ancien',
  status: 'draft',
  lifecycle_status: 'activated',
  is_public: false,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

vi.mock('../../lib/supabase', () => {
  const builder = (table: string) => {
    const record: (typeof calls)[number] = { table }
    calls.push(record)
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      update: (payload: Record<string, unknown>) => {
        record.update = payload
        return chain
      },
      maybeSingle: async () => ({ data: ROW, error: null }),
    }
    return chain
  }
  return {
    supabase: {
      from: builder,
      rpc: async (name: string, args: Record<string, unknown>) => {
        calls.push({ table: 'rpc', rpc: [name, args] })
        return { data: { ...ROW, status: 'active' }, error: null }
      },
    },
  }
})

import { SupabaseQrRepository } from './SupabaseQrRepository'

describe('SupabaseQrRepository.update', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it('envoie des noms de colonnes SQL (destination_url), jamais de camelCase', async () => {
    await new SupabaseQrRepository().update(
      'qr-1',
      { title: '  Mon TAGGO  ', destinationUrl: 'https://example.test/nouveau' },
      'owner-1',
    )

    const written = calls.find((call) => call.update)?.update
    expect(written).toEqual({ title: 'Mon TAGGO', destination_url: 'https://example.test/nouveau' })
    expect(written).not.toHaveProperty('destinationUrl')
  })

  it('passe par set_taggo_status pour changer le statut, pas par un update direct', async () => {
    await new SupabaseQrRepository().update(
      'qr-1',
      { title: 'Titre', destinationUrl: 'https://example.test/x', status: 'active' },
      'owner-1',
    )

    expect(calls.some((call) => call.rpc?.[0] === 'set_taggo_status')).toBe(true)
    const written = calls.find((call) => call.update)?.update ?? {}
    expect(Object.keys(written)).not.toContain('status')
  })
})
