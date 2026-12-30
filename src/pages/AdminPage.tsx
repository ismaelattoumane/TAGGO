import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { MfaGate } from '../features/admin/MfaGate'
import { OrdersPanel } from '../features/admin/OrdersPanel'
import { ProductsPanel } from '../features/admin/ProductsPanel'
import { TaggosPanel } from '../features/admin/TaggosPanel'
import { WithdrawalsPanel } from '../features/admin/WithdrawalsPanel'
import { signInErrorMessage } from '../features/auth/authErrors'
import { PasswordField } from '../features/auth/PasswordField'
import { emailProblem } from '../lib/fieldErrors'
import { usePageSeo } from '../lib/usePageSeo'

const TABS = [
  ['orders', 'Commandes', OrdersPanel],
  ['products', 'Produits et prix', ProductsPanel],
  ['taggos', 'TAGGO', TaggosPanel],
  ['withdrawals', 'Rétractations', WithdrawalsPanel],
] as const

/** admin.taggo.space. L'accès aux données est contrôlé par `api/admin`, pas par cette page. */
export function AdminPage() {
  usePageSeo({ title: 'Administration — TAGGO', description: 'Administration TAGGO.', noindex: true })
  const { user, loading, signIn, signOut } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('orders')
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

  return (
    <main className="admin">
      <header className="admin-header">
        <h1>Administration TAGGO</h1>
        {user ? <button type="button" className="ghost-button" onClick={() => void signOut()}>Se déconnecter</button> : null}
      </header>

      {loading ? <p role="status">Chargement…</p> : !user ? (
        <form className="auth-form panel" onSubmit={login} noValidate>
          <label htmlFor="admin-email">
            Email
            <input id="admin-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <PasswordField id="admin-password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} />
          {error ? <p role="alert" className="form-error">{error}</p> : null}
          <button type="submit" className="primary-button">Se connecter</button>
        </form>
      ) : (
        <MfaGate key={user.id}>
          <nav aria-label="Sections" className="admin-tabs">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" className={tab === id ? 'primary-button' : 'ghost-button'}
                aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>
          {TABS.map(([id, , Panel]) => (tab === id ? <Panel key={id} /> : null))}
        </MfaGate>
      )}
    </main>
  )
}
