import { useEffect, useState } from 'react'
import { formatPriceCents } from '../shop/price'
import { adminFetch } from './adminApi'

type Stats = { orders: number; revenueCents: number; toShip: number; stock: number; withdrawals: number }

export function OverviewPanel() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    adminFetch<{ stats: Stats }>('stats')
      .then((data) => setStats(data.stats))
      .catch(() => setError('Chiffres indisponibles.'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!stats) return <p role="status">Chargement…</p>

  const cards = [
    ['Commandes payées', String(stats.orders)],
    ['Total encaissé (hors remboursements)', formatPriceCents(stats.revenueCents)],
    ['À expédier', String(stats.toShip)],
    ['TAGGO en stock', String(stats.stock)],
    ['Rétractations à traiter', String(stats.withdrawals)],
  ]
  return (
    <div className="admin-grid">
      {cards.map(([label, value]) => (
        <article className="panel" key={label}>
          <p className="step-count">{label}</p>
          <h3>{value}</h3>
        </article>
      ))}
    </div>
  )
}
