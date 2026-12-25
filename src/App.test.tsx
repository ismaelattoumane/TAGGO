import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('@vercel/analytics/react', () => ({ Analytics: () => null }))
vi.mock('./context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
vi.mock('./context/CartContext', () => ({
  CartProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

describe('App : cadre commun de toutes les pages', () => {
  it('n’ajoute aucun texte « TAGGO » brut au-dessus des pages', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/page']}>
        <Routes>
          <Route element={<App />}>
            <Route path="/page" element={<p>Contenu de la page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Contenu de la page')).toBeInTheDocument()
    // Reste du gabarit de départ : une barre sans style qui s'affichait partout.
    expect(container.querySelector('.app-bar')).toBeNull()
    expect(screen.queryByText('TAGGO')).toBeNull()
  })
})
