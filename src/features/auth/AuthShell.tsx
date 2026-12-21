import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { TaggoWordmark } from '../landing/TaggoWordmark'
import './AuthShell.css'

/**
 * Cadre commun des pages de connexion, d'inscription et de mot de passe.
 *
 * Ces pages n'avaient ni logo ni issue : un visiteur arrivé par erreur n'avait
 * aucun moyen de revenir au site. Le logo ramène à l'accueil, et un lien de
 * retour mène à l'accueil ou à la boutique.
 */
export function AuthShell({ children, centered = false }: { children: ReactNode; centered?: boolean }) {
  return (
    <main className="auth-shell">
      <div className="auth-shell__stack">
        <Link to="/" className="auth-shell__brand" aria-label="TAGGO — Accueil">
          <TaggoWordmark className="auth-shell__logo" />
        </Link>

        <section className={`auth-panel${centered ? ' auth-panel--centered' : ''}`}>{children}</section>

        <p className="auth-shell__back">
          <Link to="/">Retour à l’accueil</Link>
          <span aria-hidden="true"> · </span>
          <Link to="/shop">Boutique</Link>
        </p>
      </div>
    </main>
  )
}
