import { useState } from 'react'
import { formatPriceCents } from '../shop/price'
import { Drawer } from './Drawer'
import { date, useAdminData } from './useAdminData'

type User = { id: string; email: string; createdAt: string; lastSignInAt: string | null; confirmed: boolean }
type Detail = {
  profile: { first_name: string | null; last_name: string | null; display_name: string | null } | null
  taggos: { id: string; public_id: string; lifecycle_status: string }[]
  orders: { id: string; status: string; subtotal_cents: number; created_at: string }[]
}

function UserDrawer({ user, onClose }: { user: User; onClose: () => void }) {
  const { data, error } = useAdminData<Detail>('user', `&id=${user.id}`)
  const name = [data?.profile?.first_name, data?.profile?.last_name].filter(Boolean).join(' ') || data?.profile?.display_name
  return (
    <Drawer title={user.email} onClose={onClose}>
      <dl className="admin-dl">
        <dt>Nom</dt><dd>{name || '—'}</dd>
        <dt>Inscrit le</dt><dd>{date(user.createdAt)}</dd>
        <dt>Dernière connexion</dt><dd>{date(user.lastSignInAt)}</dd>
        <dt>Email confirmé</dt><dd>{user.confirmed ? 'Oui' : 'Non'}</dd>
      </dl>
      {error ? <p role="alert">Détail indisponible.</p> : !data ? <p role="status">Chargement…</p> : (
        <>
          <h3>TAGGO ({data.taggos.length})</h3>
          <ul>{data.taggos.map((taggo) => <li key={taggo.id}>{taggo.public_id} · {taggo.lifecycle_status}</li>)}</ul>
          <h3>Commandes ({data.orders.length})</h3>
          <ul>{data.orders.map((order) => <li key={order.id}>{date(order.created_at)} · {formatPriceCents(order.subtotal_cents)} · {order.status}</li>)}</ul>
        </>
      )}
    </Drawer>
  )
}

export function UsersPanel() {
  const { data, error } = useAdminData<{ users: User[] }>('users')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<User | null>(null)
  if (error) return <p role="alert">Clients indisponibles.</p>
  if (!data) return <p role="status">Chargement…</p>
  return (
    <>
      <label htmlFor="user-search">Rechercher un email</label>
      <input id="user-search" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="admin-grid">
        {data.users.filter((user) => user.email.toLowerCase().includes(search.trim().toLowerCase())).map((user) => (
          <button type="button" className="panel admin-card" key={user.id} onClick={() => setOpen(user)}>
            <strong>{user.email}</strong>
            <span>Inscrit le {date(user.createdAt)}</span>
          </button>
        ))}
      </div>
      {open ? <UserDrawer user={open} onClose={() => setOpen(null)} /> : null}
    </>
  )
}
