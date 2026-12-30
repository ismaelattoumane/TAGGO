import { useCallback, useEffect, useState } from 'react'
import { useAdminAction } from './actions'
import { adminFetch } from './adminApi'
import { Drawer } from './Drawer'
import { date } from './useAdminData'

type Withdrawal = {
  id: string
  created_at: string
  full_name: string
  email: string
  order_reference: string
  details: string
  handled_at: string | null
}

export function WithdrawalsPanel() {
  const [rows, setRows] = useState<Withdrawal[] | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(() => {
    adminFetch<{ withdrawals: Withdrawal[] }>('withdrawals')
      .then((data) => setRows(data.withdrawals))
      .catch(() => setMessage('Rétractations indisponibles.'))
  }, [])
  useEffect(load, [load])

  const run = useAdminAction()
  const [open, setOpen] = useState<Withdrawal | null>(null)

  function handle(id: string) {
    setOpen(null)
    run({
      question: 'Marquer cette rétractation comme traitée ?',
      action: 'handled', body: { id },
      undo: { action: 'handled', body: { id, handled: false } },
      done: 'Rétractation marquée traitée.', after: load,
    })
  }

  if (!rows) return <p role="status">{message || 'Chargement…'}</p>
  return (
    <>
      <p>Le remboursement se fait dans Stripe ; un remboursement total suspend ensuite les TAGGO de la commande.</p>
      <p aria-live="polite">{message}</p>
      {rows.length === 0 ? <p>Aucune déclaration.</p> : null}
      <div className="admin-grid">
        {rows.map((row) => (
          <button type="button" className="panel admin-card" key={row.id} onClick={() => setOpen(row)}>
            <strong>{date(row.created_at)} · {row.full_name}</strong>
            <span>Commande : {row.order_reference}</span>
            <span>{row.handled_at ? `Traitée le ${date(row.handled_at)}` : 'À traiter'}</span>
          </button>
        ))}
      </div>
      {open ? (
        <Drawer title={open.full_name} onClose={() => setOpen(null)}>
          <dl className="admin-dl">
            <dt>Reçue le</dt><dd>{new Date(open.created_at).toLocaleString('fr-FR')}</dd>
            <dt>Email</dt><dd><a href={`mailto:${open.email}`}>{open.email}</a></dd>
            <dt>Commande</dt><dd>{open.order_reference}</dd>
            <dt>Précisions</dt><dd>{open.details || '—'}</dd>
          </dl>
          {open.handled_at ? null : <button type="button" className="primary-button" onClick={() => handle(open.id)}>Marquer traitée</button>}
        </Drawer>
      ) : null}
    </>
  )
}
