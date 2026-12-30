import { createSign } from 'node:crypto'

/**
 * Google Analytics Data API, avec un compte de service. Ne compte que les
 * visiteurs ayant accepté la mesure d'audience. `null` = non configuré.
 */
export type GaReport = { visitors: number; views: number; pages: { path: string; views: number }[] }

export async function googleReport(env: Record<string, string | undefined> = process.env): Promise<GaReport | null> {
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

  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(property)}:runReport`, {
    method: 'POST',
    headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      metricAggregations: ['TOTAL'],
      limit: 10,
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('ga_report_failed')
  type Row = { dimensionValues?: { value: string }[]; metricValues: { value: string }[] }
  const report = (await response.json()) as { rows?: Row[]; totals?: Row[] }
  return {
    views: Number(report.totals?.[0]?.metricValues[0]?.value ?? 0),
    visitors: Number(report.totals?.[0]?.metricValues[1]?.value ?? 0),
    pages: (report.rows ?? []).map((row) => ({ path: row.dimensionValues?.[0]?.value ?? '', views: Number(row.metricValues[0]?.value) })),
  }
}
