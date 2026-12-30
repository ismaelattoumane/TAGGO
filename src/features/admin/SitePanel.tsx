import { useEffect, useState, type FormEvent } from 'react'
import { adminFetch } from './adminApi'

export function SitePanel() {
  const [announcement, setAnnouncement] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    adminFetch<{ announcement: string }>('settings')
      .then((data) => setAnnouncement(data.announcement))
      .catch(() => setMessage('Réglages indisponibles.'))
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    try {
      await adminFetch('settings', { announcement })
      setMessage('Enregistré. Visible sur le site en moins d’une minute.')
    } catch {
      setMessage('Enregistrement impossible. Réessayez.')
    }
  }

  if (announcement === null) return <p role="status">{message || 'Chargement…'}</p>
  return (
    <form className="panel auth-form" onSubmit={save} noValidate>
      <label htmlFor="announcement">
        Bandeau d’annonce ({announcement.length}/200, vide = masqué)
        <input id="announcement" maxLength={200} value={announcement} onChange={(event) => setAnnouncement(event.target.value)} />
      </label>
      <button type="submit" className="primary-button">Enregistrer</button>
      <p aria-live="polite">{message}</p>
    </form>
  )
}
