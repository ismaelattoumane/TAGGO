import { LandingFooter } from '../../landing/LandingFooter'
import { LandingHeader } from '../../landing/LandingHeader'
import { CART_CTA, SITE_LINKS } from '../../landing/siteLinks'
import { useCart } from '../../../context/CartContext'

/** Shop navigation — the landing header with shop links and a cart badge. */
export function ShopHeader() {
  const { itemCount } = useCart()

  return <LandingHeader links={SITE_LINKS} cta={CART_CTA} cartCount={itemCount} />
}

/** Shop footer — same component as the landing page, with working routes. */
export function ShopFooter() {
  return <LandingFooter navigation={SITE_LINKS} />
}