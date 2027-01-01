import { useState } from 'react'
import { formatPriceCents } from '../shop/price'
import { downloadCsv } from './csv'
import { Chart, Kpi, Loading, Ranking } from './ui'
import { useAdminData } from './useAdminData'

type Metric = { total: number; previous: number; series: { day: string; value: number }[] }
type Named = { name: string; value: number }
export type Period = {
  revenue: Metric
  orders: Metric
  scans: Metric
  signups: Metric
  topTaggos: { code: string; count: number }[]
  google: {
    visitors: number; previousVisitors: number; views: number; previousViews: number
    daily: { day: string; value: number }[]; pages: Named[]; sources: Named[]; devices: Named[]
  } | null
  googleError: boolean
}

function Report({ days }: { days: number }) {
  const { data, error } = useAdminData<Period>('stats2', `&days=${days}`)
  if (error) return <p role="alert">Statistiques indisponibles.</p>
  if (!data) return <Loading />
  const { revenue, orders, scans, signups, google } = data
  const basket = (metric: 'total' | 'previous') => (orders[metric] ? Math.round(revenue[metric] / orders[metric]) : 0)

  const exportDays = () =>
    downloadCsv(`statistiques-${days}j`, [
      ['Jour', 'Ventes (€)', 'Commandes', 'Scans', 'Nouveaux comptes'],
      ...revenue.series.map((point, i) => [point.day, (point.value / 100).toFixed(2), String(orders.series[i]?.value ?? 0), String(scans.series[i]?.value ?? 0), String(signups.series[i]?.value ?? 0)]),
    ])

  return (
    <div className="ad-stack">
      <div className="ad-kpis">
        <Kpi label="Ventes" value={formatPriceCents(revenue.total)} current={revenue.total} previous={revenue.previous} />
        <Kpi label="Commandes" value={String(orders.total)} current={orders.total} previous={orders.previous} />
        <Kpi label="Panier moyen" value={formatPriceCents(basket('total'))} current={basket('total')} previous={basket('previous')} />
        <Kpi label="Scans" value={String(scans.total)} current={scans.total} previous={scans.previous} />
        <Kpi label="Nouveaux comptes" value={String(signups.total)} current={signups.total} previous={signups.previous} />
        {google ? <Kpi label="Visiteurs (Google)" value={String(google.visitors)} current={google.visitors} previous={google.previousVisitors} /> : null}
        {google ? <Kpi label="Pages vues (Google)" value={String(google.views)} current={google.views} previous={google.previousViews} /> : null}
      </div>
      <div className="ad-columns">
        <Chart title="Ventes" series={revenue.series} format={formatPriceCents} />
        <Chart title="Commandes" series={orders.series} />
        <Chart title="Scans" series={scans.series} />
        <Chart title="Nouveaux comptes" series={signups.series} />
        {google ? <Chart title="Visiteurs par jour" series={google.daily} /> : null}
        <Ranking title="TAGGO les plus scannés" rows={data.topTaggos.map((row) => ({ name: row.code, value: row.count }))} />
        {google ? (
          <>
            <Ranking title="Pages les plus vues" rows={google.pages} />
            <Ranking title="Provenance des visites" rows={google.sources} />
            <Ranking title="Appareils" rows={google.devices} />
          </>
        ) : null}
      </div>
      <p className="ad-muted">
        {google
          ? 'Les chiffres Google ne comptent que les visiteurs ayant accepté les cookies.'
          : data.googleError ? 'Google a refusé la demande : vérifiez le compte de service.' : 'Google Analytics non configuré dans Vercel.'}
      </p>
      <button type="button" className="ghost-button" onClick={exportDays}>Exporter jour par jour (CSV)</button>
    </div>
  )
}

export function StatsPanel() {
  const [days, setDays] = useState(30)
  return (
    <div className="ad-stack">
      <div className="ad-chips" role="group" aria-label="Période">
        {[7, 30, 90].map((value) => (
          <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}>{value} jours</button>
        ))}
      </div>
      <Report key={days} days={days} />
    </div>
  )
}
