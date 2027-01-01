import { DataTable, Loading } from './ui'
import { useAdminData } from './useAdminData'

const LABELS: Record<string, string> = {
  price: 'Prix modifié', product: 'Fiche produit modifiée', block: 'TAGGO suspendu ou réactivé', stock: 'Stock ajouté',
  settings: 'Contenu du site publié', handled: 'Rétractation traitée', ship: 'Expédition', unship: 'Expédition annulée',
  report: 'Signalement traité', ban: 'Compte bloqué ou débloqué',
}

export function AuditPanel() {
  const { data, error } = useAdminData<{ entries: { id: number; created_at: string; action: string; details: string }[] }>('audit')
  if (error) return <p role="alert">Journal indisponible.</p>
  if (!data) return <Loading />
  return (
    <DataTable name="journal" rows={data.entries} rowKey={(row) => String(row.id)} empty="Aucune action enregistrée."
      columns={[
        { label: 'Action', text: (row) => LABELS[row.action] ?? row.action },
        { label: 'Date', text: (row) => new Date(row.created_at).toLocaleString('fr-FR') },
        { label: 'Détail', text: (row) => row.details },
      ]} />
  )
}
