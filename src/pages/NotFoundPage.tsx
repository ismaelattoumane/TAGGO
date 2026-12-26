import { Link } from 'react-router-dom'
import { ContentFooter, ContentHeader } from '../features/content/ContentShell'
import { usePageSeo } from '../lib/usePageSeo'
import '../features/content/content.css'

export function NotFoundPage() {
  // Unknown URLs are rewritten to index.html by the SPA host (HTTP 200), so
  // this page must never be indexed: otherwise soft-404s flood the index.
  usePageSeo({
    title: 'Page non trouvée — TAGGO',
    description: 'La page demandée n’existe pas ou a été supprimée.',
    noindex: true,
  })

  return (
    <div className="taggo-content-page">
      <ContentHeader />
      <a className="taggo-content__skip-link" href="#taggo-content">
        Aller au contenu
      </a>
      <main className="taggo-content taggo-content--centered" id="taggo-content">
        <header className="taggo-content__header">
          <p className="taggo-eyebrow">Erreur 404</p>
          <h1 className="taggo-content__title">Page non trouvée</h1>
          <p className="taggo-content__lead">
            La page que vous cherchez n’existe pas ou a été déplacée.
          </p>
        </header>
        <div className="taggo-content__actions">
          <Link to="/" className="taggo-button taggo-button--primary">
            Retour à l’accueil
          </Link>
          <Link to="/shop" className="taggo-button taggo-button--ghost">
            Voir la boutique
          </Link>
        </div>
      </main>
      <ContentFooter />
    </div>
  )
}
