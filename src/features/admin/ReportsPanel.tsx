import { useState } from 'react'
import { useAdminAction } from './actions'
import { Drawer } from './Drawer'
import { TaggoDrawer } from './TaggoDrawer'
import { Badge, DataTable, Loading } from './ui'
import { date, useAdminData } from './useAdminData'

type Report = { id: string; created_at: string; code: string; reason: string; message: string; resolved_at: string | null; taggoId: string | null; destination: string | null }

const REASONS: Record<string, string> = {
  phishing: 'Hameçonnage', offensive: 'Contenu choquant', illegal: 'Contenu illégal', privacy: 'Données personnelles', other: 'Autre',
}

export function ReportsPanel() {
  const { data, error, load } = useAdminData<{ reports: Report[] }>('reports')
  const run = useAdminAction()
  const [open, setOpen] = useState<Report | null>(null)
  const [taggo, setTaggo] = useState<string | null>(null)
  if (error) return <p role="alert">Signalements indisponibles.</p>
  if (!data) return <Loading />

  function resolve(report: Report) {
    const resolved = !report.resolved_at
    setOpen(null)
    run({
      question: resolved ? 'Classer ce signalement ?' : 'Rouvrir ce signalement ?',
      action: 'report', body: { id: report.id, resolved },
      undo: { action: 'report', body: { id: report.id, resolved: !resolved } },
      done: resolved ? 'Signalement classé.' : 'Signalement rouvert.', after: load,
    })
  }

  return (
    <>
      <DataTable name="signalements" rows={data.reports} rowKey={(row) => row.id} onOpen={setOpen} empty="Aucun signalement."
        filters={[{ label: 'À examiner', match: (row) => !row.resolved_at }, { label: 'Classés', match: (row) => Boolean(row.resolved_at) }]}
        columns={[
          { label: 'Code', text: (row) => row.code },
          { label: 'Motif', text: (row) => REASONS[row.reason] ?? row.reason },
          { label: 'Reçu le', text: (row) => date(row.created_at) },
          { label: 'État', text: (row) => (row.resolved_at ? 'Classé' : 'À examiner'), render: (row) => <Badge tone={row.resolved_at ? 'ok' : 'danger'}>{row.resolved_at ? 'Classé' : 'À examiner'}</Badge> },
        ]} />
      {open ? (
        <Drawer title={`Signalement ${open.code}`} onClose={() => setOpen(null)}>
          <dl className="admin-dl">
            <dt>Motif</dt><dd>{REASONS[open.reason] ?? open.reason}</dd>
            <dt>Précisions</dt><dd>{open.message || '—'}</dd>
            <dt>Destination</dt><dd>{open.destination || '—'}</dd>
          </dl>
          <p className="ad-muted">Ne saisissez aucun identifiant sur une destination signalée.</p>
          {open.taggoId ? (
            <button type="button" className="primary-button" onClick={() => { setTaggo(open.taggoId); setOpen(null) }}>Examiner le TAGGO</button>
          ) : <p>Ce code ne correspond à aucun TAGGO.</p>}
          <button type="button" className="ghost-button" onClick={() => resolve(open)}>{open.resolved_at ? 'Rouvrir' : 'Classer le signalement'}</button>
        </Drawer>
      ) : null}
      {taggo ? <TaggoDrawer id={taggo} onClose={() => setTaggo(null)} onChange={load} /> : null}
    </>
  )
}
