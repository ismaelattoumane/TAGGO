import { useEffect, useState, type FormEvent } from 'react'
import { useAdminAction } from './actions'
import { adminFetch } from './adminApi'
import { ProductForm, type AdminProduct } from './ProductForm'

type Variant = {
  id: string
  size: string | null
  color: string | null
  price_cents: number | null
  available: boolean
  product: { name: string; status: string } | null
}

function VariantForm({ variant }: { variant: Variant }) {
  const [price, setPrice] = useState(variant.price_cents === null ? '' : (variant.price_cents / 100).toFixed(2))
  const [available, setAvailable] = useState(variant.available)
  const [message, setMessage] = useState('')
  const run = useAdminAction()
  const name = [variant.product?.name, variant.size, variant.color].filter(Boolean).join(' · ')

  function save(event: FormEvent) {
    event.preventDefault()
    const clean = price.trim().replace(',', '.')
    const cents = clean === '' ? null : Math.round(Number(clean) * 100)
    if (cents !== null && !(/^\d+(\.\d{1,2})?$/.test(clean) && cents >= 100 && cents <= 100000)) {
      return setMessage('Prix : entre 1,00 € et 1 000,00 €, deux décimales au plus. Vide = non vendu.')
    }
    setMessage('')
    run({
      question: `Appliquer ce prix à « ${name} » ? Il sera débité aux prochains clients.`,
      action: 'price', body: { variantId: variant.id, priceCents: cents, available },
      undo: { action: 'price', body: { variantId: variant.id, priceCents: variant.price_cents, available: variant.available } },
      done: 'Prix publié.',
    })
  }

  return (
    <form className="panel auth-form" onSubmit={save} noValidate>
      <h3>{name}</h3>
      <label htmlFor={`price-${variant.id}`}>
        Prix TTC en euros
        <input id={`price-${variant.id}`} inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
      </label>
      <label htmlFor={`available-${variant.id}`} style={{ display: 'flex', gap: '0.5rem' }}>
        <input id={`available-${variant.id}`} type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} />
        En vente
      </label>
      {variant.product?.status !== 'active' ? <p className="step-count">Produit en brouillon : non visible à l’achat.</p> : null}
      <button type="submit" className="primary-button">Enregistrer</button>
      <p aria-live="polite">{message}</p>
    </form>
  )
}

export function ProductsPanel() {
  const [variants, setVariants] = useState<Variant[] | null>(null)
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    adminFetch<{ variants: Variant[]; products?: AdminProduct[] }>('products')
      .then((data) => {
        setVariants(data.variants)
        setProducts(data.products ?? [])
      })
      .catch(() => setError('Produits indisponibles.'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!variants) return <p role="status">Chargement…</p>
  return (
    <div className="admin-grid">
      {products.map((product) => <ProductForm key={product.id} product={product} />)}
      {variants.map((variant) => <VariantForm key={variant.id} variant={variant} />)}
    </div>
  )
}
