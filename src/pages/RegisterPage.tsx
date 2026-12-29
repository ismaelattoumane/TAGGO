import { AuthShell } from '../features/auth/AuthShell'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { signUpErrorMessage } from '../features/auth/authErrors'
import { getSafeAuthDestination } from '../lib/runtime'
import { usePageSeo } from '../lib/usePageSeo'
import { PasswordField } from '../features/auth/PasswordField'
import { emailProblem, passwordProblem } from '../lib/fieldErrors'
import { sanitizeText } from '../lib/validators'

export function RegisterPage() {
  usePageSeo({ title: 'Créer un compte — TAGGO', description: 'Créez votre compte TAGGO pour gérer vos vêtements connectés et vos QR codes.', noindex: true })
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = new URLSearchParams(location.search).get('returnTo')
  const destination = getSafeAuthDestination(returnTo)

  const problems = [
    () => (sanitizeText(fullName) ? null : 'Saisissez votre nom.'),
    () => emailProblem(email),
    () => passwordProblem(password),
  ]

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const problem = problems[step]!()
    setError(problem ?? '')
    if (problem) return
    if (step < 2) {
      setStep(step + 1)
      return
    }

    try {
      setLoading(true)
      await signUp(email, password, sanitizeText(fullName))
      navigate(destination)
    } catch (authError) {
      setError(signUpErrorMessage(authError))
    } finally {
      setLoading(false)
    }
  }

  const fieldProps = {
    required: true,
    autoFocus: step > 0,
    'aria-required': true,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? 'register-error' : undefined,
  } as const

  return (
    <AuthShell>
        <div className="brand-block">
          <h1>Créer un compte</h1>
          <p className="step-count" aria-live="polite">Étape {step + 1} sur 3</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {step === 0 ? (
            <label htmlFor="register-fullname">
              Comment vous appelez-vous ?
              <input id="register-fullname" name="fullName" type="text" autoComplete="name" {...fieldProps}
                value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Alex Martin" />
            </label>
          ) : null}

          {step === 1 ? (
            <label htmlFor="register-email">
              Votre email
              <input id="register-email" name="email" type="email" autoComplete="email" {...fieldProps}
                value={email} onChange={(event) => setEmail(event.target.value)} placeholder="alex@exemple.fr" />
            </label>
          ) : null}

          {step === 2 ? (
            <PasswordField id="register-password" label="Choisissez un mot de passe" autoComplete="new-password"
              showRules value={password} onChange={setPassword} />
          ) : null}

          {error ? (
            <p id="register-error" role="alert" className="form-error">
              {error}
            </p>
          ) : null}

          <button type="submit" className="primary-button" disabled={loading}>
            {step < 2 ? 'Continuer' : loading ? 'Création...' : 'S’inscrire'}
          </button>
          {step > 0 ? (
            <button type="button" className="field-toggle" disabled={loading}
              onClick={() => { setError(''); setStep(step - 1) }}>
              Retour
            </button>
          ) : null}
        </form>

        <p className="auth-link">
          Déjà inscrit ? <Link to="/login">Se connecter</Link>
        </p>
    </AuthShell>
  )
}
