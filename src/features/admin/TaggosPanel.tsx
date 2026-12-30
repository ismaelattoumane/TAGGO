import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminFetch } from './adminApi'

type Taggo = { id: string; public_id: string; lifecycle_status: string; owned: boolean; blocked: boolean }

export function TaggosPanel() {
  const [taggos, setTaggos] = useState<Taggo[] | null>(null)
  const [search, setSearch] = useState('')
  const [quantity, setQuantity] = useState('5')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(() => {
    adminFetch<{ taggos: Taggo[] }>('taggos')
      .then((data) => setTaggos(data.taggos))
      .catch(() => setMessage('TAGGO indisponibles.'))
  }, [])
  useEffect(load, [load])

  async function run(action: string, body: unknown, done: string) {
    try {
      await adminFetch(action, body)
      setMessage(done)
      load()
    } catch {
      setMessage('Action impossible. Réessayez.')
    }
    setConfirm(null)
  }

  function addStock(event: FormEvent) {
    event.preventDefault()
    const count = Number(quantity)
    if (!Number.isInteger(count) || count < 1 || count > 50) return setMessage('Quantité : un nombre entier de 1 à 50.')
    void run('stock', { quantity: count }, `${count} TAGGO ajoutés au stock.`)
  }

  if (!taggos) return <p role="status">{message || 'Chargement…'}</p>
  const stock = taggos.filter((taggo) => !taggo.owned).length
  const shown = taggos.filter((taggo) => taggo.public_id.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <>
      <form className="panel auth-form" onSubmit={addStock} noValidate>
        <p>En stock (non attribués) : <strong>{stock}</strong></p>
        <label htmlFor="stock-quantity">
          TAGGO à ajouter
          <input id="stock-quantity" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <button type="submit" className="primary-button">Ajouter au stock</button>
      </form>
      <p aria-live="polite">{message}</p>
      <label htmlFor="taggo-search">Rechercher un code</label>
      <input id="taggo-search" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="admin-grid">
        {shown.map((taggo) => (
          <article className="panel" key={taggo.id}>
            <h3>{taggo.public_id}</h3>
            <p className="step-count">
              {taggo.blocked ? 'Suspendu' : taggo.owned ? `Attribué (${taggo.lifecycle_status})` : 'En stock'}
            </p>
            <button
              type="button"
              className="ghost-button"
              onClick={() =>
                confirm === taggo.id
                  ? void run('block', { qrId: taggo.id, blocked: !taggo.blocked }, 'Enregistré.')
                  : setConfirm(taggo.id)
              }
            >
              {confirm === taggo.id ? 'Confirmer' : taggo.blocked ? 'Réactiver' : 'Suspendre'}
            </button>
          </article>
        ))}
      </div>
    </>
  )
}
