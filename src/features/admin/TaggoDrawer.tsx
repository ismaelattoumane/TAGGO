import { useEffect, useState } from 'react'
import { generateQrSvg } from '../qr/qrCode'
import { taggoUrl } from '../../lib/publicUrl'
import { Drawer } from './Drawer'
import { date, useAdminData } from './useAdminData'
import { useAdminAction } from './actions'

type Detail = {
  taggo: { public_id: string; title: string | null; destination_url: string | null; lifecycle_status: string; created_at: string; owner: string | null }
  recentScans: number
  blocked: boolean
  profile: { display_name: string | null; headline: string | null; bio: string | null; profile_url: string | null } | null
  totalScans: number
  subscription: { status: string; ends_at: string | null } | null
}

/** QR à transmettre au fournisseur : lien permanent, logo au centre. */
export function QrDownload({ code }: { code: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    void generateQrSvg(code).then(setSvg)
  }, [code])
  if (!svg) return null
  const href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return (
    <figure className="admin-qr">
      <img src={href} alt={`QR code ${code}`} width={180} height={180} />
      <figcaption>{taggoUrl(code)}</figcaption>
      <a className="link-button" href={href} download={`${code}.svg`}>Télécharger le QR (SVG)</a>
    </figure>
  )
}

export function TaggoDrawer({ id, onClose, onChange }: { id: string; onClose: () => void; onChange: () => void }) {
  const { data, error } = useAdminData<Detail>('taggo', `&id=${id}`)
  const run = useAdminAction()
  const blocked = data?.blocked ?? false
  return (
    <Drawer title={data?.taggo.public_id ?? 'TAGGO'} onClose={onClose}>
      {error ? <p role="alert">Détail indisponible.</p> : !data ? <p role="status">Chargement…</p> : (
        <>
          <dl className="admin-dl">
            <dt>Propriétaire</dt><dd>{data.taggo.owner ?? 'En stock'}</dd>
            <dt>État</dt><dd>{blocked ? 'Suspendu' : data.taggo.lifecycle_status}</dd>
            <dt>Titre</dt><dd>{data.taggo.title || '—'}</dd>
            <dt>Destination</dt><dd>{data.taggo.destination_url || '—'}</dd>
            <dt>Scans</dt><dd>{data.totalScans} au total, {data.recentScans} sur 30 jours</dd>
            <dt>Abonnement</dt><dd>{data.subscription ? `${data.subscription.status}, fin le ${date(data.subscription.ends_at)}` : 'Aucun'}</dd>
            <dt>Créé le</dt><dd>{date(data.taggo.created_at)}</dd>
          </dl>
          {data.profile ? (
            <>
              <h3>Profil public</h3>
              <dl className="admin-dl">
                <dt>Nom affiché</dt><dd>{data.profile.display_name || '—'}</dd>
                <dt>Titre</dt><dd>{data.profile.headline || '—'}</dd>
                <dt>Bio</dt><dd>{data.profile.bio || '—'}</dd>
                <dt>Lien</dt><dd>{data.profile.profile_url || '—'}</dd>
              </dl>
            </>
          ) : null}
          <QrDownload code={data.taggo.public_id} />
          <button type="button" className="ghost-button" onClick={() => {
            onClose()
            run({
              question: blocked ? 'Réactiver ce TAGGO ?' : 'Suspendre ce TAGGO ? Sa page publique sera coupée.',
              action: 'block', body: { qrId: id, blocked: !blocked },
              undo: { action: 'block', body: { qrId: id, blocked } },
              done: blocked ? 'TAGGO réactivé.' : 'TAGGO suspendu.', after: onChange,
            })
          }}>
            {blocked ? 'Réactiver' : 'Suspendre'}
          </button>
        </>
      )}
    </Drawer>
  )
}
