import { useAdminData } from './useAdminData'

type Series = { day: string; count: number }[]
type Stats = {
  scans: Series
  orders: Series
  signups: Series
  google: { visitors: number; views: number; pages: { path: string; views: number }[] } | null
  googleError: boolean
}

function Bars({ title, series }: { title: string; series: Series }) {
  const max = Math.max(1, ...series.map((point) => point.count))
  const total = series.reduce((sum, point) => sum + point.count, 0)
  return (
    <article className="panel">
      <h3>{title} : {total}</h3>
      <div className="admin-bars" role="img" aria-label={`${title} sur 30 jours, total ${total}`}>
        {series.map((point) => (
          <span key={point.day} title={`${point.day} : ${point.count}`} style={{ height: `${Math.max(3, (point.count / max) * 100)}%` }} />
        ))}
      </div>
      <p className="step-count">30 derniers jours</p>
    </article>
  )
}

export function StatsPanel() {
  const { data, error } = useAdminData<Stats>('analytics')
  if (error) return <p role="alert">Statistiques indisponibles.</p>
  if (!data) return <p role="status">Chargement…</p>
  return (
    <div className="admin-grid">
      <Bars title="Scans de TAGGO" series={data.scans} />
      <Bars title="Commandes payées" series={data.orders} />
      <Bars title="Nouveaux comptes" series={data.signups} />
      <article className="panel">
        <h3>Google Analytics</h3>
        {data.google ? (
          <>
            <p>{data.google.visitors} visiteurs, {data.google.views} pages vues (30 jours)</p>
            <ul>{data.google.pages.map((page) => <li key={page.path}>{page.path} : {page.views}</li>)}</ul>
            <p className="step-count">Seuls les visiteurs ayant accepté les cookies sont comptés.</p>
          </>
        ) : (
          <p>{data.googleError ? 'Google a refusé la demande : vérifiez le compte de service.' : 'Non configuré : ajoutez GA_PROPERTY_ID, GA_CLIENT_EMAIL et GA_PRIVATE_KEY dans Vercel.'}</p>
        )}
      </article>
    </div>
  )
}
