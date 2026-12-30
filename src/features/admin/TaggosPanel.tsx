import { useState, type FormEvent } from 'react'
import { useAdminAction } from './actions'
import { TaggoDrawer } from './TaggoDrawer'
import { useAdminData } from './useAdminData'

type Taggo = { id: string; public_id: string; lifecycle_status: string; owned: boolean; blocked: boolean }

export function TaggosPanel() {
  const { data, error, load } = useAdminData<{ taggos: Taggo[] }>('taggos')
  const run = useAdminAction()
  const [search, setSearch] = useState('')
  const [quantity, setQuantity] = useState('5')
  const [problem, setProblem] = useState('')
  const [open, setOpen] = useState<Taggo | null>(null)

  if (error) return <p role="alert">TAGGO indisponibles.</p>
  if (!data) return <p role="status">Chargement…</p>

  function addStock(event: FormEvent) {
    event.preventDefault()
    const count = Number(quantity)
    if (!Number.isInteger(count) || count < 1 || count > 50) return setProblem('Quantité : un nombre entier de 1 à 50.')
    setProblem('')
    run({
      question: `Créer ${count} nouveaux TAGGO ? Cette création ne peut pas être annulée.`,
      action: 'stock', body: { quantity: count }, done: `${count} TAGGO ajoutés au stock.`, after: load,
    })
  }

  const shown = data.taggos.filter((taggo) => taggo.public_id.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <>
      <form className="panel auth-form" onSubmit={addStock} noValidate>
        <p>En stock (non attribués) : <strong>{data.taggos.filter((taggo) => !taggo.owned).length}</strong></p>
        <label htmlFor="stock-quantity">
          TAGGO à ajouter
          <input id="stock-quantity" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        {problem ? <p role="alert" className="form-error">{problem}</p> : null}
        <button type="submit" className="primary-button">Ajouter au stock</button>
      </form>
      <label htmlFor="taggo-search">Rechercher un code</label>
      <input id="taggo-search" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="admin-grid">
        {shown.map((taggo) => (
          <button type="button" className="panel admin-card" key={taggo.id} onClick={() => setOpen(taggo)}>
            <strong>{taggo.public_id}</strong>
            <span>{taggo.blocked ? 'Suspendu' : taggo.owned ? `Attribué (${taggo.lifecycle_status})` : 'En stock'}</span>
          </button>
        ))}
      </div>
      {open ? <TaggoDrawer id={open.id} blocked={open.blocked} onClose={() => setOpen(null)} onChange={load} /> : null}
    </>
  )
}
