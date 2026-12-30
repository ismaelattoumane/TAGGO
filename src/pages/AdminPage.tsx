import { useState, type FormEvent } from 'react'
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
import '../styles/dashboard.css'

const TABS = [
  ['overview', 'Vue d’ensemble', OverviewPanel],
  ['orders', 'Commandes', OrdersPanel],
  ['products', 'Produits et prix', ProductsPanel],
  ['taggos', 'TAGGO', TaggosPanel],
  ['users', 'Clients', UsersPanel],
  ['stats', 'Statistiques', StatsPanel],
  ['withdrawals', 'Rétractations', WithdrawalsPanel],
  ['site', 'Site', SitePanel],
] as const

/** admin.taggo.space. L'accès aux données est contrôlé par `api/admin`, pas par cette page. */
export function AdminPage() {
  usePageSeo({ title: 'Administration — TAGGO', description: 'Administration TAGGO.', noindex: true })
  const { user, loading, signIn, signOut } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview')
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

  const title = TABS.find(([id]) => id === tab)![1]

  return (
    <main className="dashboard-shell admin-shell">
      <aside className="sidebar">
        {brand}
        <nav className="nav" aria-label="Sections">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" className={`nav-item${tab === id ? ' active' : ''}`}
              aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        <button type="button" className="ghost-button sidebar-sign-out" onClick={() => void signOut()}>
          Se déconnecter
        </button>
      </aside>

      <section className="main-panel admin">
        <header>
          <p className="admin-eyebrow">Administration TAGGO</p>
          <h1>{title}</h1>
        </header>
        <MfaGate key={user.id}>
          <ActionProvider>
            {TABS.map(([id, , Panel]) => (tab === id ? <Panel key={id} /> : null))}
          </ActionProvider>
        </MfaGate>
      </section>
    </main>
  )
}
