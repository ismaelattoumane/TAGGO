import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthShell } from '../auth/AuthShell'
import { ContentHeader } from '../content/ContentShell'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { LandingHeader } from './LandingHeader'

const authState: { value: { user: { id: string } | null; loading: boolean } | null } = {
  value: { user: null, loading: false },
}

vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => authState.value,
  useAuth: () => authState.value,
}))

function renderAt(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  authState.value = { user: null, loading: false }
})

describe('En-têtes publics : le site est relié au compte et à la boutique', () => {
  it('propose « Connexion » à un visiteur', () => {
    renderAt('/', <LandingHeader />)

    const banner = screen.getByRole('banner')
    expect(within(banner).getAllByRole('link', { name: 'Connexion' })[0]).toHaveAttribute('href', '/login')
    expect(within(banner).queryByRole('link', { name: 'Mon compte' })).toBeNull()
  })

  it('propose « Mon compte » à un client connecté', () => {
    authState.value = { user: { id: 'u1' }, loading: false }
    renderAt('/', <LandingHeader />)

    const banner = screen.getByRole('banner')
    expect(within(banner).getAllByRole('link', { name: 'Mon compte' })[0]).toHaveAttribute('href', '/dashboard')
    expect(within(banner).queryByRole('link', { name: 'Connexion' })).toBeNull()
  })

  it('n’affiche aucun lien de compte tant que la session est en cours de lecture', () => {
    authState.value = { user: null, loading: true }
    renderAt('/', <LandingHeader />)

    const banner = screen.getByRole('banner')
    expect(within(banner).queryByRole('link', { name: 'Connexion' })).toBeNull()
    expect(within(banner).queryByRole('link', { name: 'Mon compte' })).toBeNull()
  })

  it('mène à la boutique depuis la landing : lien du menu et bouton principal', () => {
    renderAt('/', <LandingHeader />)

    const banner = screen.getByRole('banner')
    const shopLinks = within(banner).getAllByRole('link').filter((link) => link.getAttribute('href') === '/shop')
    expect(shopLinks.length).toBeGreaterThanOrEqual(2)
    expect(within(banner).getAllByRole('link', { name: 'Commander mon TAGGO' })[0]).toHaveAttribute('href', '/shop')
  })

  it('ne renvoie plus un acheteur vers l’inscription depuis le bouton principal', () => {
    renderAt('/faq', <ContentHeader />)

    const cta = screen.getAllByRole('link', { name: 'Commander mon TAGGO' })[0]
    expect(cta).toHaveAttribute('href', '/shop')
  })
})

describe('Pages sans issue', () => {
  it('la page 404 propose l’accueil et la boutique, dans le décor du site', () => {
    renderAt('/nimporte-quoi', <NotFoundPage />)

    expect(screen.getByRole('heading', { name: 'Page non trouvée' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Voir la boutique' })).toHaveAttribute('href', '/shop')
    // En-tête et pied de page du site : la page n'est plus un cul-de-sac isolé.
    expect(screen.getAllByRole('banner').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('le cadre d’authentification ramène à l’accueil et à la boutique', () => {
    renderAt('/login', <AuthShell>contenu</AuthShell>)

    expect(screen.getByRole('link', { name: 'TAGGO — Accueil' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Boutique' })).toHaveAttribute('href', '/shop')
  })
})
