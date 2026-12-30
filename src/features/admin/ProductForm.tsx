import { useState, type FormEvent } from 'react'
import { useAdminAction } from './actions'

export type AdminProduct = {
  id: string
  name: string
  short_description: string | null
  description: string | null
  status: string
}

export function ProductForm({ product }: { product: AdminProduct }) {
  const [values, setValues] = useState({
    name: product.name,
    shortDescription: product.short_description ?? '',
    description: product.description ?? '',
    status: product.status,
  })
  const [message, setMessage] = useState('')
  const run = useAdminAction()
  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }))
  const id = (field: string) => `${field}-${product.id}`

  function save(event: FormEvent) {
    event.preventDefault()
    if (!values.name.trim()) return setMessage('Le nom du produit est obligatoire.')
    setMessage('')
    run({
      question: `Publier la fiche « ${values.name} » sur le site ?`,
      action: 'product', body: { productId: product.id, ...values },
      undo: {
        action: 'product',
        body: { productId: product.id, name: product.name, shortDescription: product.short_description ?? '', description: product.description ?? '', status: product.status },
      },
      done: 'Fiche publiée. Visible en une minute environ.',
    })
  }

  return (
    <form className="panel auth-form" onSubmit={save} noValidate>
      <h3>Fiche : {product.name}</h3>
      <label htmlFor={id('name')}>Nom<input id={id('name')} maxLength={120} value={values.name} onChange={set('name')} /></label>
      <label htmlFor={id('short')}>
        Accroche<input id={id('short')} maxLength={200} value={values.shortDescription} onChange={set('shortDescription')} />
      </label>
      <label htmlFor={id('description')}>
        Description<textarea id={id('description')} rows={5} maxLength={2000} value={values.description} onChange={set('description')} />
      </label>
      <label htmlFor={id('status')}>
        Visibilité
        <select id={id('status')} value={values.status} onChange={set('status')}>
          <option value="active">En vente</option>
          <option value="draft">Bientôt disponible (non commandable)</option>
        </select>
      </label>
      <button type="submit" className="primary-button">Enregistrer la fiche</button>
      <p aria-live="polite">{message}</p>
    </form>
  )
}
