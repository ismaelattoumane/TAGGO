import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { QrDetailPage } from './QrDetailPage'

const user = { id: 'autre-compte' }

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user }) }))
vi.mock('../components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}))
vi.mock('../features/qr/repository', () => ({
  qrRepository: { getById: async () => null },
}))
vi.mock('../features/analytics/TaggoAnalyticsPanel', () => ({
  TaggoAnalyticsPanel: () => <p>Statistiques de scans</p>,
}))
vi.mock('../features/subscriptions/TaggoSubscriptionPanel', () => ({
  TaggoSubscriptionPanel: () => <p>Abonnement</p>,
}))

describe('QrDetailPage : TAGGO d’un autre compte', () => {
  it('affiche seulement « introuvable », sans formulaire ni panneaux', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard/qr/qr-d-autrui']}>
        <Routes>
          <Route path="/dashboard/qr/:qrId" element={<QrDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'TAGGO introuvable' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull()
    expect(screen.queryByText('Abonnement')).toBeNull()
    expect(screen.queryByText('Statistiques de scans')).toBeNull()
  })
})
