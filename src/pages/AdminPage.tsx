import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { ActionProvider } from '../features/admin/actions'
import { StatsPanel } from '../features/admin/StatsPanel'
import { UsersPanel } from '../features/admin/UsersPanel'
import { MfaGate } from '../features/admin/MfaGate'
import { OrdersPanel } from '../features/admin/OrdersPanel'
import { OverviewPanel } from '../features/admin/OverviewPanel'
import { SitePanel } from '../features/admin/SitePanel'
import { ProductsPanel } from '../features/admin/ProductsPanel'
import { TaggosPanel } from '../features/admin/TaggosPanel'
import { WithdrawalsPanel } from '../features/admin/WithdrawalsPanel'
import { TaggoWordmark } from '../features/landing/TaggoWordmark'
import { signInErrorMessage } from '../features/auth/authErrors'
import { PasswordField } from '../features/auth/PasswordField'
import { emailProblem } from '../lib/fieldErrors'
import { usePageSeo } from '../lib/usePageSeo'
import { AuditPanel } from '../features/admin/AuditPanel'
import { ReportsPanel } from '../features/admin/ReportsPanel'
import '../styles/dashboard.css'
import '../styles/admin.css'

type Panel = (props: { go: (tab: string) => void }) => ReactNode

/** [identifiant, titre, description, écran], regroupés par usage. */
const GROUPS: [string, [string, string, string, Panel][]][] = [
  ['Pilotage', [
    ['overview', 'Vue d’ensemble', 'Ce qui demande votre attention et les chiffres du mois.', OverviewPanel],
    ['stats', 'Statistiques', 'Ventes, scans, comptes et fréquentation.', StatsPanel],
  ]],
  ['Ventes', [
    ['orders', 'Commandes', 'Expéditions et fiche fournisseur.', OrdersPanel],
    ['products', 'Produits et prix', 'Fiches, prix et disponibilité.', ProductsPanel],
    ['withdrawals', 'Rétractations', 'Déclarations à traiter.', WithdrawalsPanel],
  ]],
  ['Modération', [
    ['reports', 'Signalements', 'Pages signalées par les visiteurs.', ReportsPanel],
    ['taggos', 'TAGGO', 'Stock, détail et suspension.', TaggosPanel],
    ['users', 'Clients', 'Comptes, historique et blocage.', UsersPanel],
    ['audit', 'Journal', 'Les modifications faites ici.', AuditPanel],
  ]],
  ['Site', [['site', 'Contenus', 'Bandeau, entreprise, FAQ et textes légaux.', SitePanel]]],
]
const PAGES = GROUPS.flatMap(([, pages]) => pages)
const pageFromHash = () => PAGES.find(([id]) => `#${id}` === window.location.hash)?.[0] ?? 'overview'

/** admin.taggo.space. L'accès aux données est contrôlé par `api/admin`, pas par cette page. */
export function AdminPage() {
  usePageSeo({ title: 'Administration — TAGGO', description: 'Administration TAGGO.', noindex: true })
  const { user, loading, signIn, signOut } = useAuth()
  const [tab, setTab] = useState(pageFromHash)
  // L'écran reste le même après un rechargement.
  const go = (next: string) => {
    window.history.replaceState(null, '', `#${next}`)
    setTab(next)
    window.scrollTo(0, 0)
  }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function login(event: FormEvent) {
    event.preventDefault()
    const problem = emailProblem(email) ?? (password ? null : 'Saisissez votre mot de passe.')
    if (problem) return setError(problem)
    try {
      await signIn(email, password)
      setError('')
    } catch (authError) {
      setError(signInErrorMessage(authError))
    }
  }

  const brand = (
    <div className="brand-block">
      <span className="dashboard-brand"><TaggoWordmark className="dashboard-brand__logo" title="TAGGO" /></span>
    </div>
  )

  if (loading) return <p role="status" className="admin-loading">Chargement…</p>

  if (!user) {
    return (
      <main className="admin admin--gate">
        <h1>Administration TAGGO</h1>
        <form className="auth-form panel" onSubmit={login} noValidate>
          <label htmlFor="admin-email">
            Email
            <input id="admin-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <PasswordField id="admin-password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} />
          {error ? <p role="alert" className="form-error">{error}</p> : null}
          <button type="submit" className="primary-button">Se connecter</button>
        </form>
      </main>
    )
  }

  const [, title, description, Screen] = PAGES.find(([id]) => id === tab)!

  return (
    <main className="dashboard-shell admin-shell">
      <aside className="sidebar">
        {brand}
        <nav className="nav" aria-label="Sections">
          {GROUPS.map(([group, pages]) => (
            <div key={group} className="ad-nav-group">
              <p>{group}</p>
              {pages.map(([id, label]) => (
                <button key={id} type="button" className={`nav-item${tab === id ? ' active' : ''}`}
                  aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
                  {label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button type="button" className="ghost-button sidebar-sign-out" onClick={() => void signOut()}>
          Se déconnecter
        </button>
      </aside>

      <section className="main-panel admin">
        <header className="ad-header">
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        <MfaGate key={user.id}>
          <ActionProvider>
            <Screen key={tab} go={go} />
          </ActionProvider>
        </MfaGate>
      </section>
    </main>
  )
}
