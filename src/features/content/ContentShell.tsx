import { LandingFooter } from '../landing/LandingFooter'
import { LandingHeader } from '../landing/LandingHeader'
import { SITE_LINKS } from '../landing/siteLinks'

// Depuis une page de contenu, l'action principale mène à la boutique.
const CONTENT_CTA = { label: 'Commander mon TAGGO', href: '/shop' }

/** En-tête des pages de contenu : mêmes liens que la boutique. */
export function ContentHeader() {
  return <LandingHeader links={SITE_LINKS} cta={CONTENT_CTA} />
}

/** Footer commun : liens de contenu, mentions légales et gestion des cookies. */
export function ContentFooter() {
  return <LandingFooter navigation={SITE_LINKS} />
}
