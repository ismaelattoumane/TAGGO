import { useState } from 'react'
import { formatPriceCents } from '../shop/price'
import { Drawer } from './Drawer'
import { useAdminAction } from './actions'
import { Badge, DataTable, Loading } from './ui'
import { date, useAdminData } from './useAdminData'

type User = { id: string; email: string; createdAt: string; lastSignInAt: string | null; confirmed: boolean; banned: boolean }
type Detail = {
  profile: { first_name: string | null; last_name: string | null; display_name: string | null } | null
  taggos: { id: string; public_id: string; lifecycle_status: string }[]
  orders: { id: string; status: string; subtotal_cents: number; created_at: string }[]
}

function UserDrawer({ user, onClose, onChange }: { user: User; onClose: () => void; onChange: () => void }) {
  const run = useAdminAction()
  function toggleBan() {
    onClose()
    run({
      question: user.banned ? `Débloquer ${user.email} ?` : `Bloquer ${user.email} ? Il ne pourra plus se connecter et ses pages TAGGO seront coupées.`,
      action: 'ban', body: { userId: user.id, banned: !user.banned },
      undo: { action: 'ban', body: { userId: user.id, banned: user.banned } },
      done: user.banned ? 'Compte débloqué.' : 'Compte bloqué.', after: onChange,
    })
  }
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
      <button type="button" className="ghost-button" onClick={toggleBan}>{user.banned ? 'Débloquer le compte' : 'Bloquer le compte'}</button>
    </Drawer>
  )
}

export function UsersPanel() {
  const { data, error, load } = useAdminData<{ users: User[] }>('users')
  const [open, setOpen] = useState<User | null>(null)
  if (error) return <p role="alert">Clients indisponibles.</p>
  if (!data) return <Loading />
  const state = (user: User) => (user.banned ? 'Bloqué' : user.confirmed ? 'Actif' : 'Non confirmé')
  return (
    <>
      <DataTable name="clients" rows={data.users} rowKey={(user) => user.id} onOpen={setOpen} empty="Aucun client."
        filters={['Actif', 'Non confirmé', 'Bloqué'].map((label) => ({ label, match: (user: User) => state(user) === label }))}
        columns={[
          { label: 'Email', text: (user) => user.email },
          { label: 'Inscrit le', text: (user) => date(user.createdAt) },
          { label: 'Dernière connexion', text: (user) => date(user.lastSignInAt) },
          { label: 'État', text: state, render: (user) => <Badge tone={user.banned ? 'danger' : user.confirmed ? 'ok' : 'warn'}>{state(user)}</Badge> },
        ]} />
      {open ? <UserDrawer user={open} onClose={() => setOpen(null)} onChange={load} /> : null}
    </>
  )
}
