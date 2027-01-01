import { useState, type FormEvent } from 'react'

const REASONS = [
  ['phishing', 'Arnaque ou hameçonnage'], ['offensive', 'Contenu choquant'], ['illegal', 'Contenu illégal'],
  ['privacy', 'Mes données personnelles sont exposées'], ['other', 'Autre'],
] as const

/** Signalement d'une page TAGGO, examiné dans l'administration. */
export function ReportLink({ code }: { code: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('phishing')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  async function send(event: FormEvent) {
    event.preventDefault()
    setState('sending')
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'report', code, reason, message }),
      })
      setState(response.ok ? 'sent' : 'failed')
    } catch {
      setState('failed')
    }
  }

  if (state === 'sent') return <p role="status">Merci, votre signalement a été transmis.</p>
  if (!open) return <button type="button" className="link-button" onClick={() => setOpen(true)}>Signaler ce lien</button>

  return (
    <form className="taggo-contact__form" onSubmit={send}>
      <div className="taggo-contact__field">
        <label htmlFor="report-reason">Motif du signalement</label>
        <select id="report-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
          {REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="taggo-contact__field">
        <label htmlFor="report-message">Précisions (facultatif)</label>
        <textarea id="report-message" rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} />
      </div>
      {state === 'failed' ? <p role="alert">Envoi impossible. Réessayez plus tard.</p> : null}
      <button type="submit" className="primary-button" disabled={state === 'sending'}>Envoyer le signalement</button>
    </form>
  )
}
