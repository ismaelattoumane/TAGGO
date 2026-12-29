import { supabase } from '../../lib/supabase'

export async function adminFetch<T>(action: string, body?: unknown, query = ''): Promise<T> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token
  const response = await fetch(`/api/admin?action=${action}${query}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token ?? ''}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new Error(data.error ?? 'unavailable')
  return data
}
