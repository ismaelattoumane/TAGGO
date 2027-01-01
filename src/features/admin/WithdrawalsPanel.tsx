import { useCallback, useEffect, useState } from 'react'
import { useAdminAction } from './actions'
import { adminFetch } from './adminApi'
import { Drawer } from './Drawer'
import { Badge, DataTable } from './ui'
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
      <DataTable name="retractations" rows={rows} rowKey={(row) => row.id} onOpen={setOpen} empty="Aucune déclaration."
        filters={[{ label: 'À traiter', match: (row) => !row.handled_at }, { label: 'Traitées', match: (row) => Boolean(row.handled_at) }]}
        columns={[
          { label: 'Client', text: (row) => row.full_name },
          { label: 'Commande', text: (row) => row.order_reference },
          { label: 'Reçue le', text: (row) => date(row.created_at) },
          { label: 'État', text: (row) => (row.handled_at ? 'Traitée' : 'À traiter'), render: (row) => <Badge tone={row.handled_at ? 'ok' : 'warn'}>{row.handled_at ? 'Traitée' : 'À traiter'}</Badge> },
        ]} />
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
