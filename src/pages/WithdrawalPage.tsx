import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eyebrow } from '../components/ui/Typography/Typography'
import { BUSINESS } from '../config/business'
import { ContentFooter, ContentHeader } from '../features/content/ContentShell'
import {
  EMPTY_WITHDRAWAL,
  validateWithdrawal,
  WITHDRAWAL_CONFIRM_LABEL,
  type WithdrawalErrors,
  type WithdrawalValues,
} from '../features/withdrawal/withdrawalForm'
import { usePageSeo } from '../lib/usePageSeo'
import '../features/content/content.css'

const FIELDS: { name: keyof WithdrawalValues; label: string; type: string; autoComplete: string }[] = [
  { name: 'fullName', label: 'Nom et prénom', type: 'text', autoComplete: 'name' },
  { name: 'orderReference', label: 'Référence ou date de la commande', type: 'text', autoComplete: 'off' },
  { name: 'email', label: 'Email pour recevoir l’accusé de réception', type: 'email', autoComplete: 'email' },
  { name: 'details', label: 'Articles concernés (facultatif)', type: 'text', autoComplete: 'off' },
]

type Result = { receivedAt: string; id: string; acknowledged: boolean }

/** Fonctionnalité de rétractation en ligne : déclaration, puis confirmation. */
export function WithdrawalPage() {
  usePageSeo({
    title: 'Renoncer au contrat — TAGGO',
    description: 'Exercez en ligne votre droit de rétractation sur une commande TAGGO.',
    noindex: true,
  })

  const [params] = useSearchParams()
  const [values, setValues] = useState<WithdrawalValues>({
    ...EMPTY_WITHDRAWAL,
    orderReference: params.get('commande') ?? '',
  })
  const [errors, setErrors] = useState<WithdrawalErrors>({})
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateWithdrawal(values)
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length === 0) setStep('confirm')
  }

  async function confirm() {
    setSending(true)
    setFailure(null)
    try {
      const response = await fetch('/api/withdrawal', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!response.ok) throw new Error('refused')
      setResult((await response.json()) as Result)
    } catch {
      setFailure('Votre déclaration n’a pas été enregistrée.')
    }
    setSending(false)
  }

  return (
    <div className="taggo-content-page">
      <a className="taggo-content__skip-link" href="#taggo-content">Aller au contenu</a>
      <ContentHeader />
      <main className="taggo-content" id="taggo-content">
        <header className="taggo-content__header">
          <Eyebrow>Rétractation</Eyebrow>
          <h1 className="taggo-content__title">Renoncer au contrat</h1>
          <p className="taggo-content__lead">
            Vous n’avez aucun motif à donner. Les délais, conditions et retours sont décrits dans les{' '}
            <Link to="/legal/terms">conditions générales de vente</Link>.
          </p>
        </header>

        <section className="taggo-content__section">
          {result ? (
            <div role="status">
              <p className="taggo-content__paragraph">
                Votre déclaration a été enregistrée le {new Date(result.receivedAt).toLocaleString('fr-FR')}.
                Numéro d’enregistrement : {result.id}.
              </p>
              <p className="taggo-content__paragraph">
                {result.acknowledged
                  ? 'Un accusé de réception vient de vous être envoyé par email.'
                  : 'L’accusé de réception par email n’a pas encore pu partir. Conservez ce numéro, ou écrivez-nous.'}
              </p>
            </div>
          ) : step === 'form' ? (
            <form className="taggo-contact__form" noValidate onSubmit={review}>
              {FIELDS.map((field) => (
                <div className="taggo-contact__field" key={field.name}>
                  <label htmlFor={`withdrawal-${field.name}`}>{field.label}</label>
                  <input
                    id={`withdrawal-${field.name}`}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    value={values[field.name]}
                    aria-invalid={errors[field.name] ? true : undefined}
                    aria-describedby={errors[field.name] ? `withdrawal-${field.name}-error` : undefined}
                    onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                  />
                  {errors[field.name] ? (
                    <p className="taggo-contact__error" id={`withdrawal-${field.name}-error`} role="alert">
                      {errors[field.name]}
                    </p>
                  ) : null}
                </div>
              ))}
              <p className="taggo-content__note">
                Ces données servent à traiter votre rétractation. Voir la{' '}
                <Link to="/legal/privacy">politique de confidentialité</Link>.
              </p>
              <div>
                <button type="submit" className="taggo-button taggo-button--primary">Continuer</button>
              </div>
            </form>
          ) : (
            <div>
              <p className="taggo-content__paragraph">
                Je vous notifie ma rétractation du contrat suivant : {values.orderReference}
                {values.details ? ` (${values.details})` : ''}, au nom de {values.fullName}. Accusé de réception
                à envoyer à {values.email}.
              </p>
              <button type="button" className="taggo-button taggo-button--primary" disabled={sending} onClick={confirm}>
                {sending ? 'Envoi en cours…' : WITHDRAWAL_CONFIRM_LABEL}
              </button>{' '}
              <button type="button" className="link-button" disabled={sending} onClick={() => setStep('form')}>
                Modifier
              </button>
              {failure ? (
                <p className="taggo-contact__error" role="alert">
                  {failure} Réessayez ou écrivez à{' '}
                  <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a>.
                </p>
              ) : null}
            </div>
          )}
        </section>
      </main>
      <ContentFooter />
    </div>
  )
}
