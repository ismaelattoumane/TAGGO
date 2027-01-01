import type { SupabaseClient } from '@supabase/supabase-js'
import { googleReport } from './analytics.js'
import { json } from './http.js'
import type { ApiResponse } from './types.js'

const DAY = 86_400_000
type Row = { at: string; value: number; code?: string | null }

/** Série journalière de la période, et total de la période précédente pour comparer. */
export function summarize(rows: Row[], days: number, now = Date.now()) {
  const series = new Map<string, number>()
  for (let i = days - 1; i >= 0; i -= 1) series.set(new Date(now - i * DAY).toISOString().slice(0, 10), 0)
  const first = [...series.keys()][0]!
  let previous = 0
  for (const row of rows) {
    const day = row.at.slice(0, 10)
    if (series.has(day)) series.set(day, series.get(day)! + row.value)
    else if (day < first) previous += row.value
  }
  const total = [...series.values()].reduce((sum, value) => sum + value, 0)
  return { total, previous, series: [...series].map(([day, value]) => ({ day, value })) }
}

export async function adminStats(client: SupabaseClient, days: number): Promise<ApiResponse> {
  // Deux périodes : l'actuelle et celle d'avant.
  const since = new Date(Date.now() - 2 * days * DAY).toISOString()
  const [scans, orders, users] = await Promise.all([
    client.from('taggo_scans').select('scanned_at, taggo:qr_codes(public_id)').gt('scanned_at', since).limit(10000),
    client.from('orders').select('paid_at, subtotal_cents, status').gt('paid_at', since).limit(10000),
    client.from('profiles').select('created_at').gt('created_at', since).limit(10000),
  ])
  if (scans.error || orders.error || users.error) return json(503, { ok: false, error: 'unavailable' })

  const scanRows = (scans.data as unknown as { scanned_at: string; taggo: { public_id: string } | null }[])
  const orderRows = (orders.data as { paid_at: string; subtotal_cents: number; status: string }[]).filter((row) => row.status !== 'refunded')
  const start = new Date(Date.now() - days * DAY).toISOString()
  const top = new Map<string, number>()
  for (const row of scanRows) {
    if (row.scanned_at > start && row.taggo) top.set(row.taggo.public_id, (top.get(row.taggo.public_id) ?? 0) + 1)
  }

  let google = null
  let googleError = false
  try {
    google = await googleReport(days)
  } catch {
    googleError = true
  }

  return json(200, {
    ok: true,
    revenue: summarize(orderRows.map((row) => ({ at: row.paid_at, value: row.subtotal_cents })), days),
    orders: summarize(orderRows.map((row) => ({ at: row.paid_at, value: 1 })), days),
    scans: summarize(scanRows.map((row) => ({ at: row.scanned_at, value: 1 })), days),
    signups: summarize((users.data as { created_at: string }[]).map((row) => ({ at: row.created_at, value: 1 })), days),
    topTaggos: [...top].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([code, count]) => ({ code, count })),
    google,
    googleError,
  })
}
