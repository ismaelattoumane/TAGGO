import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eyebrow } from '../components/ui/Typography/Typography'
import { BUSINESS } from '../config/business'
import { CONTACT_CHANNELS, CONTACT_SECTIONS, CONTACT_UPDATED_AT } from '../content/contact/contactContent'
import { ContentBlocks } from '../features/content/ContentBlocks'
import { ContentFooter, ContentHeader } from '../features/content/ContentShell'
import {
  EMPTY_CONTACT_FORM,
  validateContactForm,
  type ContactFormErrors,
  type ContactFormValues,
} from '../features/contact/contactForm'
import { usePageSeo } from '../lib/usePageSeo'
import '../features/content/content.css'

const TITLE = 'Contact TAGGO — Écrire à l’équipe'
const DESCRIPTION =
  'Contactez l’équipe TAGGO : formulaire de contact, e-mail officiel et liens vers la FAQ, la livraison et les mentions légales.'

const FIELD_LABELS: { name: keyof ContactFormValues; label: string; type: string }[] = [
  { name: 'name', label: 'Prénom', type: 'text' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'subject', label: 'Sujet', type: 'text' },
  { name: 'orderReference', label: 'Référence de commande (facultatif)', type: 'text' },
]

type SendState = 'idle' | 'sending' | 'sent' | 'too_many' | 'failed'

/**
 * Page de contact (`/contact`). Le message est envoyé à `/api/contact`, qui le
 * transmet par e-mail sans le stocker.
 */
export function ContactPage() {
  usePageSeo({ title: TITLE, description: DESCRIPTION, canonicalPath: '/contact' })

  const [params] = useSearchParams()
  const [values, setValues] = useState<ContactFormValues>({
    ...EMPTY_CONTACT_FORM,
    subject: (params.get('sujet') ?? '').slice(0, 120),
  })
  const [errors, setErrors] = useState<ContactFormErrors>({})
  const [state, setState] = useState<SendState>('idle')
  const [website, setWebsite] = useState('')
  const [step, setStep] = useState<1 | 2>(1)

  function update(name: keyof ContactFormValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationErrors = validateContactForm(values)
    if (step === 1) {
      // Première étape : seul le message est vérifié.
      const first = { subject: validationErrors.subject, message: validationErrors.message }
      setErrors(first)
      if (!first.subject && !first.message) setStep(2)
      return
    }
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setState('sending')
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...values, website }),
      })
      if (response.ok) {
        setValues(EMPTY_CONTACT_FORM)
        setStep(1)
        setState('sent')
      } else {
        setState(response.status === 429 ? 'too_many' : 'failed')
      }
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="taggo-content-page">
      <a className="taggo-content__skip-link" href="#taggo-content">
        Aller au contenu
      </a>

      <ContentHeader />

      <main className="taggo-content" id="taggo-content">
        <header className="taggo-content__header">
          <Eyebrow>Contact</Eyebrow>
          <h1 className="taggo-content__title">Nous contacter</h1>
          <p className="taggo-content__lead">
            Une question sur un TAGGO, une commande, une taille ou un retour ? Le canal officiel de
            TAGGO est l’email.
          </p>
        </header>

        <section className="taggo-content__section" aria-labelledby="contact-canaux">
          <h2 className="taggo-content__section-title" id="contact-canaux">
            Canaux de contact
          </h2>

          <div className="taggo-contact__channels">
            {CONTACT_CHANNELS.map((channel) => (
              <article className="taggo-contact__channel" key={channel.id}>
                <p className="taggo-contact__channel-label">{channel.label}</p>
                <p className="taggo-contact__channel-value">
                  {channel.href ? (
                    <a href={channel.href}>{channel.value}</a>
                  ) : (
                    channel.value
                  )}
                </p>
                <ContentBlocks blocks={channel.blocks} />
              </article>
            ))}
          </div>
        </section>

        <section className="taggo-content__section" aria-labelledby="contact-formulaire">
          <h2 className="taggo-content__section-title" id="contact-formulaire">
            Envoyer un message
          </h2>
          <p className="taggo-content__paragraph">
            Ton nom, ton adresse et ton message sont utilisés uniquement pour te répondre. Voir la{' '}
            <Link to="/legal/privacy">politique de confidentialité</Link>.
          </p>

          <form className="taggo-contact__form" noValidate onSubmit={onSubmit}>
            <p className="step-count" aria-live="polite">Étape {step} sur 2 : {step === 1 ? 'votre message' : 'pour vous répondre'}</p>

            {FIELD_LABELS.filter((field) => (field.name === 'subject') === (step === 1)).map((field) => {
              const errorId = `contact-${field.name}-error`

              return (
                <div className="taggo-contact__field" key={field.name}>
                  <label htmlFor={`contact-${field.name}`}>{field.label}</label>
                  <input
                    id={`contact-${field.name}`}
                    name={field.name}
                    type={field.type}
                    value={values[field.name]}
                    autoComplete={field.name === 'email' ? 'email' : 'on'}
                    aria-invalid={errors[field.name] ? true : undefined}
                    aria-describedby={errors[field.name] ? errorId : undefined}
                    onChange={(event) => update(field.name, event.target.value)}
                  />
                  {errors[field.name] ? (
                    <p className="taggo-contact__error" id={errorId} role="alert">
                      {errors[field.name]}
                    </p>
                  ) : null}
                </div>
              )
            })}

            <div className="taggo-contact__field" hidden={step !== 1}>
              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                name="message"
                rows={6}
                value={values.message}
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                onChange={(event) => update('message', event.target.value)}
              />
              {errors.message ? (
                <p className="taggo-contact__error" id="contact-message-error" role="alert">
                  {errors.message}
                </p>
              ) : null}
            </div>

            {/* Champ piège anti-robots : hors écran et hors navigation clavier. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px' }}>
              <label htmlFor="contact-website">Ne pas remplir</label>
              <input id="contact-website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </div>

            <div>
              <button type="submit" className="taggo-button taggo-button--primary" disabled={state === 'sending'}>
                {step === 1 ? 'Continuer' : state === 'sending' ? 'Envoi en cours…' : 'Envoyer'}
              </button>{' '}
              {step === 2 ? (
                <button type="button" className="field-toggle" onClick={() => setStep(1)}>Modifier mon message</button>
              ) : null}
            </div>

            <div aria-live="polite">
              {state === 'sent' ? (
                <p className="taggo-contact__hint" role="status">
                  Ton message a été envoyé. Nous répondrons à l’adresse indiquée.
                </p>
              ) : null}
              {state === 'too_many' || state === 'failed' ? (
                <p className="taggo-contact__error" role="alert">
                  {state === 'too_many' ? 'Trop de messages envoyés. Réessaie plus tard ou' : 'L’envoi a échoué. Réessaie ou'}{' '}
                  <a href={`mailto:${BUSINESS.supportEmail}`}>écris à {BUSINESS.supportEmail}</a>.
                </p>
              ) : null}
            </div>
          </form>
        </section>

        {CONTACT_SECTIONS.map((section) => (
          <section className="taggo-content__section" key={section.id} id={section.id}>
            <h2 className="taggo-content__section-title">{section.title}</h2>
            <ContentBlocks blocks={section.blocks} />
          </section>
        ))}

        <section className="taggo-content__section" aria-labelledby="contact-liens">
          <h2 className="taggo-content__section-title" id="contact-liens">
            Pages utiles
          </h2>
          <ul className="taggo-content__list">
            <li>
              <Link to="/faq">Questions fréquentes</Link>
            </li>
            <li>
              <Link to="/shipping">Livraison et retours</Link>
            </li>
            <li>
              <Link to="/legal/terms">Conditions générales de vente</Link>
            </li>
            <li>
              <Link to="/legal/privacy">Politique de confidentialité</Link>
            </li>
            <li>
              <Link to="/legal/notice">Mentions légales</Link>
            </li>
          </ul>
          <p className="taggo-content__note">Dernière révision de cette page : {CONTACT_UPDATED_AT}.</p>
        </section>
      </main>

      <ContentFooter />
    </div>
  )
}