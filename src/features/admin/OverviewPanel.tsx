import { formatPriceCents } from '../shop/price'
import { Chart, Kpi, Loading } from './ui'
import { useAdminData } from './useAdminData'
import type { Period } from './StatsPanel'

type Todo = { orders: number; revenueCents: number; toShip: number; stock: number; withdrawals: number; reports: number }

export function OverviewPanel({ go }: { go: (tab: string) => void }) {
  const todo = useAdminData<{ stats: Todo }>('stats')
  const stats = useAdminData<Period>('stats2', '&days=30')
  if (todo.error || stats.error) return <p role="alert">Chiffres indisponibles.</p>
  if (!todo.data || !stats.data) return <Loading />
  const { toShip, withdrawals, reports, stock } = todo.data.stats
  const { revenue, orders, scans, signups } = stats.data
  const tasks = [
    ['orders', toShip, 'commande(s) à expédier'],
    ['reports', reports, 'signalement(s) à examiner'],
    ['withdrawals', withdrawals, 'rétractation(s) à traiter'],
    ['taggos', stock < 5 ? stock : 0, 'TAGGO restant(s) en stock'],
  ] as const

  return (
    <div className="ad-stack">
      <section className="ad-card">
        <h2>À traiter</h2>
        {tasks.every(([, count]) => !count) && stock > 0 ? <p className="ad-muted">Rien en attente.</p> : (
          <ul className="ad-tasks">
            {tasks.filter(([id, count]) => count > 0 || (id === 'taggos' && stock === 0)).map(([id, count, label]) => (
              <li key={id}><button type="button" onClick={() => go(id)}><strong>{count}</strong> {label}<span aria-hidden="true">→</span></button></li>
            ))}
          </ul>
        )}
      </section>
      <div className="ad-kpis">
        <Kpi label="Ventes (30 jours)" value={formatPriceCents(revenue.total)} current={revenue.total} previous={revenue.previous} onClick={() => go('stats')} />
        <Kpi label="Commandes" value={String(orders.total)} current={orders.total} previous={orders.previous} onClick={() => go('orders')} />
        <Kpi label="Scans" value={String(scans.total)} current={scans.total} previous={scans.previous} onClick={() => go('stats')} />
        <Kpi label="Nouveaux comptes" value={String(signups.total)} current={signups.total} previous={signups.previous} onClick={() => go('users')} />
      </div>
      <Chart title="Ventes par jour" series={revenue.series} format={formatPriceCents} />
    </div>
  )
}
