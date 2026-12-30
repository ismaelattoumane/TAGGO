import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { formatPriceCents } from '../shop/price'
import { adminFetch } from './adminApi'

type Shipment = { status: 'shipped' | 'delivered'; carrier_name: string | null; tracking_number: string | null }
type Order = {
  id: string
  paid_at: string
  subtotal_cents: number
  order_items: { quantity: number; product_type?: string; product: { name: string } | null; variant: { size: string | null; color: string | null } | null }[]
  shipment: Shipment | Shipment[] | null
}

const FIELDS = [
  ['carrierName', 'Transporteur'],
  ['trackingNumber', 'Numéro de suivi'],
  ['trackingUrl', 'Lien de suivi (https://)'],
] as const

function OrderCard({ order, onChange }: { order: Order; onChange: () => void }) {
  const shipment = Array.isArray(order.shipment) ? order.shipment[0] : order.shipment
  const [address, setAddress] = useState<string | null>(null)
  const [values, setValues] = useState({ carrierName: '', trackingNumber: '', trackingUrl: '' })
  const [message, setMessage] = useState('')

  async function showAddress() {
    try {
      const data = await adminFetch<{ address: string | null }>('address', undefined, `&order_id=${order.id}`)
      setAddress(data.address ?? 'Aucune adresse : commande antérieure à la collecte d’adresse.')
    } catch {
      setAddress('Adresse indisponible.')
    }
  }

  async function send(event: 'shipped' | 'delivered') {
    if (values.trackingUrl && !values.trackingUrl.startsWith('https://')) {
      return setMessage('Le lien de suivi doit commencer par « https:// ».')
    }
    try {
      const data = await adminFetch<{ email: string }>('ship', { orderId: order.id, event, ...values })
      setMessage(data.email === 'sent' || data.email === 'duplicate' ? 'Enregistré, client prévenu.' : 'Enregistré, mais l’email n’est pas parti.')
      onChange()
    } catch {
      setMessage('Enregistrement impossible. Réessayez.')
    }
  }

  return (
    <article className="panel">
      <h3>
        {new Date(order.paid_at).toLocaleDateString('fr-FR')} · {formatPriceCents(order.subtotal_cents)}
      </h3>
      <p className="step-count">
        Commande {order.id.slice(0, 8)} ·{' '}
        {shipment ? (shipment.status === 'delivered' ? 'Livrée' : 'Expédiée') : 'À expédier'}
      </p>
      <ul>
        {order.order_items.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.product
              ? [item.product.name, item.variant?.size, item.variant?.color].filter(Boolean).join(' · ')
              : 'Première année de service (incluse)'}
          </li>
        ))}
      </ul>
      {address ? <p style={{ whiteSpace: 'pre-line' }}>{address}</p> : (
        <button type="button" className="ghost-button" onClick={showAddress}>Voir l’adresse</button>
      )}
      {!shipment ? (
        <details>
          <summary>Expédier</summary>
          <form className="auth-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void send('shipped') }} noValidate>
            {FIELDS.map(([field, label]) => (
              <label key={field} htmlFor={`${field}-${order.id}`}>
                {label}
                <input id={`${field}-${order.id}`} value={values[field]}
                  onChange={(event) => setValues({ ...values, [field]: event.target.value })} />
              </label>
            ))}
            <button type="submit" className="primary-button">Marquer comme expédiée</button>
          </form>
        </details>
      ) : shipment.status === 'shipped' ? (
        <button type="button" className="primary-button" onClick={() => send('delivered')}>Marquer comme livrée</button>
      ) : null}
      <p aria-live="polite">{message}</p>
    </article>
  )
}

export function OrdersPanel() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    adminFetch<{ orders: Order[] }>('orders')
      .then((data) => setOrders(data.orders))
      .catch(() => setError('Commandes indisponibles.'))
  }, [])
  useEffect(load, [load])

  if (error) return <p role="alert">{error}</p>
  if (!orders) return <p role="status">Chargement…</p>
  if (orders.length === 0) return <p>Aucune commande payée.</p>
  return <div className="admin-grid">{orders.map((order) => <OrderCard key={order.id} order={order} onChange={load} />)}</div>
}
