import { linkProblem } from '../lib/fieldErrors'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DashboardLayout } from '../components/DashboardLayout'
import { Eyebrow } from '../components/ui/Typography/Typography'
import { sanitizeText } from '../lib/validators'
import { qrRepository } from '../features/qr/repository'
import { TaggoAnalyticsPanel } from '../features/analytics/TaggoAnalyticsPanel'
import { TaggoSubscriptionPanel } from '../features/subscriptions/TaggoSubscriptionPanel'
import { CopyButton } from '../components/CopyButton'
import { buildPublicTaggoUrl } from '../lib/publicUrl'
import { generateQrPng, generateQrSvg } from '../features/qr/qrCode'
import type { PublicProfileInput } from '../features/qr/publicProfile'
import { usePageSeo } from '../lib/usePageSeo'

function downloadFile(content: string, fileName: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function downloadPng(dataUrl: string, fileName: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = fileName
  link.click()
}

export function QrDetailPage() {
  usePageSeo({ title: 'Mon QR code — TAGGO', description: 'Modifiez la destination de votre QR code TAGGO.', noindex: true })
  const { qrId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [destinationUrl, setDestinationUrl] = useState('')
  const [status, setStatus] = useState<'draft' | 'active' | 'inactive' | 'archived'>('draft')
  const [publicId, setPublicId] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [headline, setHeadline] = useState('')
  const [bio, setBio] = useState('')
  const [profileUrl, setProfileUrl] = useState('')
  const [qrPng, setQrPng] = useState('')
  const [qrSvg, setQrSvg] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!qrId) {
        setMessage('TAGGO introuvable.')
        setLoading(false)
        return
      }

      setNotFound(false)
      try {
        const qr = await qrRepository.getById(qrId, user?.id)
        if (!qr) {
          setNotFound(true)
          setLoading(false)
          return
        }

        setTitle(qr.title)
        setDestinationUrl(qr.destinationUrl)
        setStatus(qr.status)
        setPublicId(qr.publicId)
        const publicProfile = await qrRepository.getPublicProfile(qr.id, user?.id)
        setDisplayName(publicProfile?.displayName ?? qr.title)
        setHeadline(publicProfile?.headline ?? '')
        setBio(publicProfile?.bio ?? '')
        setProfileUrl(publicProfile?.profileUrl ?? '')
      } catch {
        setMessage('Impossible de charger ce TAGGO pour le moment.')
      }
      setLoading(false)
    }
    if (user) void load()
  }, [qrId, user])

  useEffect(() => {
    if (!publicId) return
    void Promise.all([generateQrPng(publicId), generateQrSvg(publicId)]).then(([png, svg]) => {
      setQrPng(png)
      setQrSvg(svg)
    }).catch(() => {
      setMessage('Impossible de générer le QR code pour le moment.')
    })
  }, [publicId])

  const handleSave = async () => {
    if (!qrId) return

    const cleanedTitle = sanitizeText(title)
    const cleanedDisplayName = sanitizeText(displayName).slice(0, 80)
    const cleanedHeadline = sanitizeText(headline).slice(0, 120)
    const cleanedBio = sanitizeText(bio).slice(0, 500)
    const cleanedProfileUrl = profileUrl.trim()
    const destinationProblem = linkProblem(destinationUrl)
    const profileProblem = cleanedProfileUrl ? linkProblem(cleanedProfileUrl) : null
    const problems = [
      cleanedTitle ? null : 'Titre : donnez un nom à ce TAGGO.',
      destinationProblem ? `Destination : ${destinationProblem}` : null,
      cleanedDisplayName ? null : 'Nom affiché : ce champ est vide.',
      profileProblem ? `Lien du profil : ${profileProblem}` : null,
    ].filter(Boolean)

    if (problems.length > 0) {
      setMessage(problems.join(' '))
      return
    }

    setSaving(true)
    try {
      const updated = await qrRepository.update(qrId, {
        title: cleanedTitle,
        destinationUrl,
        status,
      }, user?.id)

      if (updated) {
        const publicProfile: PublicProfileInput = {
          displayName: cleanedDisplayName,
          headline: cleanedHeadline,
          bio: cleanedBio,
          profileUrl: cleanedProfileUrl,
        }
        const savedProfile = await qrRepository.savePublicProfile(qrId, publicProfile, user?.id)
        if (!savedProfile) {
          setMessage('Le TAGGO a été enregistré, mais le profil public n’a pas pu être sauvegardé.')
          return
        }
        setMessage('QR mis à jour avec succès.')
        setTimeout(() => {
          navigate('/dashboard')
        }, 1000)
      } else {
        setMessage('Erreur lors de la sauvegarde.')
      }
    } catch {
      setMessage('Impossible de sauvegarder ce TAGGO pour le moment.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!qrId) return

    if (await qrRepository.remove(qrId, user?.id)) {
      setMessage('TAGGO supprimé avec succès.')
      setTimeout(() => {
        navigate('/dashboard')
      }, 1000)
    } else {
      setMessage('Erreur lors de la suppression.')
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <section className="panel" aria-busy="true">
          <p role="status">Chargement...</p>
        </section>
      </DashboardLayout>
    )
  }

  if (notFound) {
    return (
      <DashboardLayout>
        <section className="panel">
          <h1>TAGGO introuvable</h1>
          <p>Ce TAGGO n’apparaît pas dans votre compte.</p>
          <Link to="/dashboard" className="ghost-button">Retour au tableau de bord</Link>
        </section>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <header className="topbar">
        <div>
          <Eyebrow>Détail du TAGGO</Eyebrow>
          <h1>{publicId || 'TAGGO'}</h1>
          <p className="topbar-subtitle">Configurez votre QR code, son profil public et son abonnement.</p>
        </div>
        <Link to="/dashboard" className="ghost-button">Retour au tableau de bord</Link>
      </header>

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Ton QR TAGGO</p>
            <h2>Scanne pour ouvrir ta page publique</h2>
          </div>
        </div>
        <div className="qr-code-panel" aria-labelledby="qr-code-title">
          {qrPng ? <img className="qr-code-image" src={qrPng} alt={`QR code de ${publicId}`} /> : <p role="status">Génération du QR code...</p>}
          <strong>{publicId}</strong>
          <p>Ce QR ouvre ta page TAGGO publique.</p>
          <div className="qr-code-actions">
            <button type="button" className="primary-button" onClick={() => downloadPng(qrPng, `TAGGO-${publicId}.png`)} disabled={!qrPng}>
              Télécharger PNG
            </button>
            <button type="button" className="ghost-button" onClick={() => downloadFile(qrSvg, `TAGGO-${publicId}.svg`, 'image/svg+xml')} disabled={!qrSvg}>
              Télécharger SVG
            </button>
            <CopyButton text={publicId ? buildPublicTaggoUrl(publicId) : ''} label="Copier le lien" />
            {publicId ? (
              <a className="link-button" href={buildPublicTaggoUrl(publicId)} target="_blank" rel="noreferrer">
                Ouvrir la page
              </a>
            ) : null}
          </div>
        </div>
      </section>

      {qrId ? <TaggoSubscriptionPanel qrId={qrId} publicId={publicId} /> : null}

      {qrId ? <TaggoAnalyticsPanel qrId={qrId} publicId={publicId} /> : null}

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Configuration</p>
            <h2>Détails et profil public</h2>
          </div>
        </div>

        <div className="auth-form detail-form">
          <label htmlFor="qr-title">
            Nom du TAGGO
            <input
              id="qr-title"
              name="qrTitle"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>

          <label htmlFor="qr-destination">
            Destination publique
            <input
              id="qr-destination"
              name="qrDestination"
              type="url"
              inputMode="url"
              value={destinationUrl}
              onChange={(event) => setDestinationUrl(event.target.value)}
            />
          </label>

          <label htmlFor="qr-status">
            Statut
            <select
              id="qr-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as typeof status)}
            >
              <option value="draft">draft</option>
              <option value="active">active</option>
              <option value="inactive">inactive</option>
              <option value="archived">archived</option>
            </select>
          </label>

          <fieldset className="profile-fields">
            <legend>Profil public</legend>
            <label htmlFor="profile-display-name">
              Nom affiché
              <input id="profile-display-name" maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            </label>
            <label htmlFor="profile-headline">
              Phrase d’accroche
              <input id="profile-headline" maxLength={120} value={headline} onChange={(event) => setHeadline(event.target.value)} />
            </label>
            <label htmlFor="profile-bio">
              Bio
              <textarea id="profile-bio" maxLength={500} rows={4} value={bio} onChange={(event) => setBio(event.target.value)} />
            </label>
            <label htmlFor="profile-url">
              Lien de profil
              <input id="profile-url" type="url" inputMode="url" value={profileUrl} onChange={(event) => setProfileUrl(event.target.value)} />
            </label>
          </fieldset>

          {message ? (
            <p role="status" className="form-error">
              {message}
            </p>
          ) : null}

          <div className="detail-actions">
            <button type="button" className="primary-button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
            <button
              type="button"
              className="ghost-button danger-button"
              onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
            >
              Supprimer
            </button>
          </div>

          {showDeleteConfirm && (
            <div className="delete-confirmation">
              <p className="delete-confirmation-title">
                Confirmer la suppression ?
              </p>
              <p className="delete-confirmation-copy">
                Cette action est irréversible.
              </p>
              <div className="detail-actions">
                <button
                  type="button"
                  className="ghost-button danger-button"
                  onClick={() => void handleDelete()}
                >
                  Supprimer définitivement
                </button>
                <button type="button" className="ghost-button" onClick={() => setShowDeleteConfirm(false)}>
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  )
}
