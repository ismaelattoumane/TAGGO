import type { Product } from '../productTypes'

/**
 * Product media.
 * Renders the production photo when it exists, otherwise an accessible
 * placeholder: no fake asset is invented before the production photography.
 */
export function ProductMedia({ product, className }: { product: Product; className?: string }) {
  const classes = ['shop-media', className].filter(Boolean).join(' ')
  const image = product.images[0]

  if (image) {
    return <img className={classes} src={image.src} alt={image.alt} loading="lazy" />
  }

  const hoodie = /hoodie/i.test(product.name)

  return (
    <div
      className={`${classes} shop-media--placeholder`}
      role="img"
      aria-label={`${product.name} — illustration, photographie à venir`}
    >
      {/* Dessin schématique, volontairement non photographique. */}
      <svg className="shop-media__drawing" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        {hoodie ? <path d="M72 46C72 18 128 18 128 46L114 62H86Z" fill="#1d2540" /> : null}
        <path
          d={
            hoodie
              ? 'M70 42 38 56 14 150l24 7 20-58v77h84V99l20 58 24-7-24-94-32-14c-8 22-52 22-60 0Z'
              : 'M70 36 36 50 14 90l28 14 14-22v92h88V82l14 22 28-14-22-40-34-14c-6 20-54 20-60 0Z'
          }
          fill="#2b2f4a"
        />
        <g fill="#f5e1da">
          <path d="M80 92h14v14H80Zm26 0h14v14h-14Zm-26 26h14v14H80Z" />
          <path d="M98 92h5v10h-5Zm0 16h10v6H98Zm14 2h8v8h-8Zm-12 10h6v12h-6Zm10 4h10v8h-10Zm-30-14h8v4h-8Z" />
        </g>
      </svg>
      <span className="shop-media__caption" aria-hidden="true">Illustration</span>
    </div>
  )
}
