import { useState } from 'react'
import { Link } from 'react-router-dom'
import { exportAccountData } from './exportData'

export function AccountDataPanel({ userId }: { userId: string }) {
  const [error, setError] = useState<string | null>(null)

  async function download() {
    setError(null)
    try {
      const url = URL.createObjectURL(new Blob([await exportAccountData(userId)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'mes-donnees-taggo.json'
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('Le téléchargement a échoué. Réessayez ou contactez le support.')
    }
  }

  return (
    <section className="panel">
      <h2>Vos données</h2>
      <p className="topbar-subtitle">
        Téléchargez les données de votre compte. La suppression est traitée à la main : certaines données de commande
        peuvent devoir être conservées.
      </p>
      <p style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button type="button" className="ghost-button" onClick={download}>Télécharger mes données</button>
        <Link className="link-button" to="/contact?sujet=Suppression%20de%20mon%20compte">Demander la suppression</Link>
      </p>
      {error ? <p role="alert">{error}</p> : null}
    </section>
  )
}
