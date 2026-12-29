import { supabase } from '../../lib/supabase'

/** Droit d'accès : les données du compte, lues avec les droits du client (RLS). */
export async function exportAccountData(userId: string): Promise<string> {
  if (!supabase) throw new Error('unavailable')
  const read = async (query: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await query
    if (error) throw new Error('export_failed')
    return data
  }
  const profile = await read(supabase.from('profiles').select('*').eq('id', userId))
  const taggos = (await read(supabase.from('qr_codes').select('*').eq('owner_id', userId))) as { id: string }[]
  const publicProfiles = await read(
    supabase.from('public_profiles').select('*').in('qr_code_id', taggos.map((taggo) => taggo.id)),
  )
  const orders = await read(supabase.from('orders').select('*, order_items(*)').eq('customer_id', userId))
  return JSON.stringify({ exportedAt: new Date().toISOString(), profile, taggos, publicProfiles, orders }, null, 2)
}
