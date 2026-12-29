import { useState } from 'react'
import { PASSWORD_RULES } from '../../lib/fieldErrors'

type Props = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'new-password' | 'current-password'
  /** Affiche les règles cochées au fil de la frappe et les conseils de sécurité. */
  showRules?: boolean
  error?: string | null
}

export function PasswordField({ id, label, value, onChange, autoComplete, showRules = false, error }: Props) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        required
        aria-required="true"
        aria-invalid={error ? true : undefined}
        aria-describedby={[error ? `${id}-error` : '', showRules ? `${id}-rules` : ''].join(' ').trim() || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="button" className="field-toggle" aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? 'Masquer' : 'Afficher'}
      </button>
      {showRules ? (
        <>
          <ul id={`${id}-rules`} className="password-rules">
            {PASSWORD_RULES.map((rule) => (
              <li key={rule.id} data-ok={rule.test(value)}>
                <span aria-hidden="true">{rule.test(value) ? '✓' : '○'}</span> {rule.label}
                <span className="visually-hidden">{rule.test(value) ? ' : respecté' : ' : à compléter'}</span>
              </li>
            ))}
          </ul>
          <details className="security-tips">
            <summary>Conseils de sécurité</summary>
            <p>
              Utilisez un mot de passe différent pour chaque site, idéalement une phrase longue, et un gestionnaire de
              mots de passe. TAGGO ne vous demandera jamais votre mot de passe par email ou par téléphone.
            </p>
          </details>
        </>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="form-error">{error}</p>
      ) : null}
    </div>
  )
}
