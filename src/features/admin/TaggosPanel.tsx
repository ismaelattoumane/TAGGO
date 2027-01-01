import { useState, type FormEvent } from 'react'
import { useAdminAction } from './actions'
import { TaggoDrawer } from './TaggoDrawer'
import { Badge, DataTable, Loading } from './ui'
import { useAdminData } from './useAdminData'

type Taggo = { id: string; public_id: string; lifecycle_status: string; owned: boolean; blocked: boolean }

export function TaggosPanel() {
  const { data, error, load } = useAdminData<{ taggos: Taggo[] }>('taggos')
  const run = useAdminAction()
  const [quantity, setQuantity] = useState('5')
  const [problem, setProblem] = useState('')
  const [open, setOpen] = useState<Taggo | null>(null)

  if (error) return <p role="alert">TAGGO indisponibles.</p>
  if (!data) return <Loading />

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

  const state = (taggo: Taggo) => (taggo.blocked ? 'Suspendu' : taggo.owned ? 'Attribué' : 'En stock')

  return (
    <>
      <form className="ad-card auth-form ad-inline" onSubmit={addStock} noValidate>
        <label htmlFor="stock-quantity">
          TAGGO à ajouter au stock
          <input id="stock-quantity" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <button type="submit" className="primary-button">Ajouter au stock</button>
        {problem ? <p role="alert" className="form-error">{problem}</p> : null}
      </form>
      <DataTable name="taggo" rows={data.taggos} rowKey={(taggo) => taggo.id} onOpen={setOpen} empty="Aucun TAGGO : ajoutez du stock."
        filters={['En stock', 'Attribué', 'Suspendu'].map((label) => ({ label, match: (taggo: Taggo) => state(taggo) === label }))}
        columns={[
          { label: 'Code', text: (taggo) => taggo.public_id },
          { label: 'État', text: state, render: (taggo) => <Badge tone={taggo.blocked ? 'danger' : taggo.owned ? 'ok' : 'neutral'}>{state(taggo)}</Badge> },
          { label: 'Cycle de vie', text: (taggo) => taggo.lifecycle_status },
        ]} />
      {open ? <TaggoDrawer id={open.id} onClose={() => setOpen(null)} onChange={load} /> : null}
    </>
  )
}
