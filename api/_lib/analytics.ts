import { createSign } from 'node:crypto'

/**
 * Google Analytics Data API, avec un compte de service. Ne compte que les
 * visiteurs ayant accepté la mesure d'audience. `null` = non configuré.
 */
type Named = { name: string; value: number }
export type GaReport = {
  visitors: number
  previousVisitors: number
  views: number
  previousViews: number
  daily: { day: string; value: number }[]
  pages: Named[]
  sources: Named[]
  devices: Named[]
}

/** Aucun code ni identifiant n'est affiché, même pour d'anciennes données. */
export function safePath(path: string): string {
  return path.replace(/^\/(t|qr|activate)\/.+/, '/$1/…').replace(/^\/dashboard\/(qr|orders)\/.+/, '/dashboard/$1/…')
}

type Row = { dimensionValues?: { value: string }[]; metricValues: { value: string }[] }

function named(rows: Row[] | undefined, rename: (value: string) => string = (value) => value): Named[] {
  const totals = new Map<string, number>()
  for (const row of rows ?? []) {
    const name = rename(row.dimensionValues?.[0]?.value ?? '')
    totals.set(name, (totals.get(name) ?? 0) + Number(row.metricValues[0]?.value ?? 0))
  }
  return [...totals].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }))
}

export async function googleReport(days = 30, env: Record<string, string | undefined> = process.env): Promise<GaReport | null> {
  const { GA_PROPERTY_ID: property, GA_CLIENT_EMAIL: email, GA_PRIVATE_KEY: key } = env
  if (!property || !email || !key) return null

  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.replace(/\\n/g, '\n'), 'base64url')
  const token = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(8000),
  })
  const { access_token: access } = (await token.json()) as { access_token?: string }
  if (!access) throw new Error('ga_auth_failed')

  const current = { startDate: `${days - 1}daysAgo`, endDate: 'today', name: 'current' }
  const previous = { startDate: `${2 * days - 1}daysAgo`, endDate: `${days}daysAgo`, name: 'previous' }
  const report = (dimension: string, metric: string) => ({
    dateRanges: [current],
    dimensions: [{ name: dimension }],
    metrics: [{ name: metric }],
    limit: 250,
  })
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(property)}:batchRunReports`, {
    method: 'POST',
    headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      requests: [
        { dateRanges: [current, previous], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }] },
        report('date', 'activeUsers'),
        report('pagePath', 'screenPageViews'),
        report('sessionDefaultChannelGroup', 'sessions'),
        report('deviceCategory', 'activeUsers'),
      ],
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('ga_report_failed')
  const { reports } = (await response.json()) as { reports: { rows?: Row[] }[] }
  const range = (name: string, metric: number) =>
    Number(reports[0]?.rows?.find((row) => row.dimensionValues?.[0]?.value === name)?.metricValues[metric]?.value ?? 0)

  return {
    visitors: range('current', 0),
    previousVisitors: range('previous', 0),
    views: range('current', 1),
    previousViews: range('previous', 1),
    daily: (reports[1]?.rows ?? [])
      .map((row) => ({ day: row.dimensionValues![0]!.value.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'), value: Number(row.metricValues[0]!.value) }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    pages: named(reports[2]?.rows, safePath),
    sources: named(reports[3]?.rows),
    devices: named(reports[4]?.rows),
  }
}
