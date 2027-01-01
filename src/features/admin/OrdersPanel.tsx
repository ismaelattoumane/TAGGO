import { useState, type FormEvent } from 'react'
import { taggoUrl } from '../../lib/publicUrl'
import { formatPriceCents } from '../shop/price'
import { useAdminAction } from './actions'
import { Drawer } from './Drawer'
import { QrDownload } from './TaggoDrawer'
import { Badge, DataTable, Loading } from './ui'
import { date, useAdminData } from './useAdminData'

type Shipment = { status: 'shipped' | 'delivered'; carrier_name: string | null; tracking_number: string | null }
type Order = {
  id: string
  paid_at: string
  subtotal_cents: number
  order_items: { quantity: number; product_type?: string; product: { name: string } | null; variant: { size: string | null; color: string | null } | null }[]
  shipment: Shipment | Shipment[] | null
}

const FIELDS = [['carrierName', 'Transporteur'], ['trackingNumber', 'Numéro de suivi'], ['trackingUrl', 'Lien de suivi (https://)']] as const
const one = (order: Order) => (Array.isArray(order.shipment) ? order.shipment[0] : order.shipment)
const status = (order: Order) => (one(order) ? (one(order)!.status === 'delivered' ? 'Livrée' : 'Expédiée') : 'À expédier')
const lines = (order: Order) =>
  order.order_items
    .filter((item) => item.product)
    .map((item) => `${item.quantity} × ${[item.product!.name, item.variant?.size && `taille ${item.variant.size}`, item.variant?.color && `couleur ${item.variant.color}`].filter(Boolean).join(', ')}`)

function OrderDrawer({ order, onClose, onChange }: { order: Order; onClose: () => void; onChange: () => void }) {
  const detail = useAdminData<{ email: string | null; paymentReference: string | null; codes: string[] }>('order', `&order_id=${order.id}`)
  const delivery = useAdminData<{ address: string | null }>('address', `&order_id=${order.id}`)
  const run = useAdminAction()
  const [values, setValues] = useState({ carrierName: '', trackingNumber: '', trackingUrl: '' })
  const [message, setMessage] = useState('')
  const address = delivery.data?.address ?? (delivery.data || delivery.error ? 'Adresse indisponible (commande ancienne ?)' : 'Chargement…')
  const codes = detail.data?.codes ?? []
  const shipment = one(order)

  const supplierText = () =>
    [`Commande ${order.id} du ${date(order.paid_at)}`, '', 'Articles :', ...lines(order), '', 'QR à imprimer (logo au centre) :',
      ...codes.map((code) => `${code} : ${taggoUrl(code)}`), '', 'Livraison :', address].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(supplierText())
      setMessage('Fiche copiée.')
    } catch {
      setMessage('Copie impossible : sélectionnez le texte à la main.')
    }
  }

  function ship(event: 'shipped' | 'delivered') {
    if (values.trackingUrl && !values.trackingUrl.startsWith('https://')) return setMessage('Le lien de suivi doit commencer par « https:// ».')
    onClose()
    run({
      question: `Marquer la commande comme ${event === 'shipped' ? 'expédiée' : 'livrée'} ? Un email sera envoyé au client et ne pourra pas être rappelé.`,
      action: 'ship', body: { orderId: order.id, event, ...values },
      undo: event === 'shipped' ? { action: 'unship', body: { orderId: order.id } } : undefined,
      done: 'Commande mise à jour.', after: onChange,
    })
  }

  return (
    <Drawer title={`Commande ${order.id.slice(0, 8)}`} onClose={onClose}>
      <dl className="admin-dl">
        <dt>Payée le</dt><dd>{date(order.paid_at)} · {formatPriceCents(order.subtotal_cents)}</dd>
        <dt>Client</dt><dd>{detail.data?.email ?? '—'}</dd>
        <dt>Paiement Stripe</dt><dd>{detail.data?.paymentReference ?? '—'}</dd>
        <dt>Articles</dt><dd>{lines(order).join(' ; ')}</dd>
        <dt>Livraison</dt><dd style={{ whiteSpace: 'pre-line' }}>{address}</dd>
        <dt>Suivi</dt><dd>{status(order)} {shipment?.carrier_name} {shipment?.tracking_number}</dd>
      </dl>
      <button type="button" className="primary-button" disabled={!detail.data} onClick={copy}>Copier la fiche fournisseur</button>
      <p aria-live="polite">{message}</p>
      {codes.map((code) => <QrDownload key={code} code={code} />)}
      {!shipment ? (
        <form className="auth-form" onSubmit={(event: FormEvent) => { event.preventDefault(); ship('shipped') }} noValidate>
          <h3>Expédier</h3>
          {FIELDS.map(([field, label]) => (
            <label key={field} htmlFor={field}>
              {label}
              <input id={field} value={values[field]} onChange={(event) => setValues({ ...values, [field]: event.target.value })} />
            </label>
          ))}
          <button type="submit" className="primary-button">Marquer comme expédiée</button>
        </form>
      ) : shipment.status === 'shipped' ? (
        <button type="button" className="ghost-button" onClick={() => ship('delivered')}>Marquer comme livrée</button>
      ) : null}
    </Drawer>
  )
}

export function OrdersPanel() {
  const { data, error, load } = useAdminData<{ orders: Order[] }>('orders')
  const [open, setOpen] = useState<Order | null>(null)
  if (error) return <p role="alert">Commandes indisponibles.</p>
  if (!data) return <Loading />
  return (
    <>
      <DataTable name="commandes" rows={data.orders} rowKey={(order) => order.id} onOpen={setOpen} empty="Aucune commande payée."
        filters={['À expédier', 'Expédiée', 'Livrée'].map((label) => ({ label, match: (order: Order) => status(order) === label }))}
        columns={[
          { label: 'Commande', text: (order) => order.id.slice(0, 8) },
          { label: 'Date', text: (order) => date(order.paid_at) },
          { label: 'Articles', text: (order) => lines(order).join(' ; ') },
          { label: 'Montant', text: (order) => formatPriceCents(order.subtotal_cents) },
          { label: 'État', text: status, render: (order) => <Badge tone={status(order) === 'À expédier' ? 'warn' : 'ok'}>{status(order)}</Badge> },
        ]} />
      {open ? <OrderDrawer order={open} onClose={() => setOpen(null)} onChange={load} /> : null}
    </>
  )
}
