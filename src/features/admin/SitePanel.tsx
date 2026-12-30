import { useState, type FormEvent } from 'react'
import { BUSINESS, PLACEHOLDER_LABELS, type PendingFieldKey } from '../../config/business'
import { useAdminAction } from './actions'
import { useAdminData } from './useAdminData'

const LEGAL = [
  ['legal_terms', 'CGV'], ['legal_privacy', 'Confidentialité'], ['legal_notice', 'Mentions légales'],
  ['legal_cookies', 'Cookies'], ['legal_shipping', 'Livraison et retours'],
] as const

/** Un réglage : brouillon local, confirmation à l'enregistrement, annulation possible. */
function Setting({ name, label, saved, rows = 1, max, onSaved }: { name: string; label: string; saved: string; rows?: number; max: number; onSaved: () => void }) {
  const [value, setValue] = useState(saved)
  const run = useAdminAction()
  function save(event: FormEvent) {
    event.preventDefault()
    run({
      question: `Publier « ${label} » sur le site ?`,
      action: 'settings', body: { key: name, value },
      undo: { action: 'settings', body: { key: name, value: saved } },
      done: 'Publié. Visible sur le site en une minute environ.', after: onSaved,
    })
  }
  return (
    <form className="auth-form" onSubmit={save} noValidate>
      <label htmlFor={name}>
        {label}
        {rows > 1
          ? <textarea id={name} rows={rows} maxLength={max} value={value} onChange={(event) => setValue(event.target.value)} />
          : <input id={name} maxLength={max} value={value} onChange={(event) => setValue(event.target.value)} />}
      </label>
      <button type="submit" className="primary-button" disabled={value === saved}>Publier</button>
    </form>
  )
}

function parse<T>(value: string | undefined, fallback: T): T {
  try {
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

/** Les questions s'écrivent en blocs : la question, puis la réponse à la ligne. */
const toText = (faq: { question: string; answer: string }[]) => faq.map((item) => `${item.question}\n${item.answer}`).join('\n\n')
const fromText = (text: string) =>
  text.split(/\n\s*\n/).map((block) => {
    const [question = '', ...answer] = block.trim().split('\n')
    return { question, answer: answer.join(' ') }
  }).filter((item) => item.question && item.answer)

function BusinessForm({ saved, onSaved }: { saved: Record<string, string>; onSaved: () => void }) {
  const [values, setValues] = useState(saved)
  const run = useAdminAction()
  const keys = Object.keys(PLACEHOLDER_LABELS) as PendingFieldKey[]
  return (
    <form className="auth-form" noValidate onSubmit={(event) => {
      event.preventDefault()
      run({
        question: 'Publier ces informations sur les pages légales ?',
        action: 'settings', body: { key: 'business', value: JSON.stringify(values) },
        undo: { action: 'settings', body: { key: 'business', value: JSON.stringify(saved) } },
        done: 'Publié. Visible au prochain chargement des pages.', after: onSaved,
      })
    }}>
      {keys.map((key) => (
        <label key={key} htmlFor={`business-${key}`}>
          {PLACEHOLDER_LABELS[key]}
          <input id={`business-${key}`} maxLength={300} value={values[key] ?? ''} placeholder={BUSINESS[key] ?? 'À compléter'}
            onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
        </label>
      ))}
      <button type="submit" className="primary-button">Publier les informations</button>
    </form>
  )
}

export function SitePanel() {
  const { data, error, load } = useAdminData<{ settings: Record<string, string> }>('settings')
  if (error) return <p role="alert">Réglages indisponibles.</p>
  if (!data) return <p role="status">Chargement…</p>
  const settings = data.settings
  const faq = toText(parse(settings.faq, []))

  return (
    <div className="admin-sections">
      <section className="panel">
        <h3>Bandeau d’annonce (vide = masqué)</h3>
        <Setting key={settings.announcement} name="announcement" label="Texte du bandeau" max={200} saved={settings.announcement ?? ''} onSaved={load} />
      </section>
      <details className="panel">
        <summary>Informations de l’entreprise</summary>
        <BusinessForm saved={parse(settings.business, {})} onSaved={load} />
      </details>
      <details className="panel">
        <summary>Questions ajoutées à la FAQ</summary>
        <FaqSetting key={faq} saved={faq} onSaved={load} />
      </details>
      <details className="panel">
        <summary>Textes légaux</summary>
        <p>Laissé vide, le texte d’origine reste affiché. Un texte saisi le remplace entièrement (un paragraphe par ligne vide).</p>
        {LEGAL.map(([key, label]) => (
          <Setting key={`${key}${settings[key] ?? ''}`} name={key} label={label} rows={8} max={30000} saved={settings[key] ?? ''} onSaved={load} />
        ))}
      </details>
    </div>
  )
}

function FaqSetting({ saved, onSaved }: { saved: string; onSaved: () => void }) {
  const [value, setValue] = useState(saved)
  const run = useAdminAction()
  return (
    <form className="auth-form" noValidate onSubmit={(event) => {
      event.preventDefault()
      run({
        question: 'Publier ces questions dans la FAQ ?',
        action: 'settings', body: { key: 'faq', value: JSON.stringify(fromText(value)) },
        undo: { action: 'settings', body: { key: 'faq', value: JSON.stringify(fromText(saved)) } },
        done: 'FAQ publiée.', after: onSaved,
      })
    }}>
      <label htmlFor="faq">
        Une question sur une ligne, sa réponse en dessous, puis une ligne vide
        <textarea id="faq" rows={8} maxLength={20000} value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <button type="submit" className="primary-button">Publier la FAQ</button>
    </form>
  )
}
