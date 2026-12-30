import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from './adminApi'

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

  async function handle(id: string) {
    try {
      await adminFetch('handled', { id })
      load()
    } catch {
      setMessage('Enregistrement impossible. Réessayez.')
    }
  }

  if (!rows) return <p role="status">{message || 'Chargement…'}</p>
  return (
    <>
      <p>Le remboursement se fait dans Stripe ; un remboursement total suspend ensuite les TAGGO de la commande.</p>
      <p aria-live="polite">{message}</p>
      {rows.length === 0 ? <p>Aucune déclaration.</p> : null}
      <div className="admin-grid">
        {rows.map((row) => (
          <article className="panel" key={row.id}>
            <h3>{new Date(row.created_at).toLocaleDateString('fr-FR')} · {row.full_name}</h3>
            <p>{row.email}</p>
            <p>Commande : {row.order_reference}</p>
            {row.details ? <p>{row.details}</p> : null}
            {row.handled_at ? (
              <p className="step-count">Traitée le {new Date(row.handled_at).toLocaleDateString('fr-FR')}</p>
            ) : (
              <button type="button" className="primary-button" onClick={() => void handle(row.id)}>Marquer traitée</button>
            )}
          </article>
        ))}
      </div>
    </>
  )
}
