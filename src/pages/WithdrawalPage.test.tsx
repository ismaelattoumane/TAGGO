import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WithdrawalPage } from './WithdrawalPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('parcours de rétractation', () => {
  it('n’envoie rien avant « Confirmer la rétractation »', async () => {
    const send = vi.fn().mockResolvedValue(
      new Response('{"ok":true,"id":"w1","receivedAt":"2027-01-15T08:30:00Z","acknowledged":true}'),
    )
    vi.stubGlobal('fetch', send)
    render(
      <MemoryRouter initialEntries={['/retractation?commande=REF-1']}>
        <WithdrawalPage />
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Nom et prénom'), { target: { value: 'Alex Test' } })
    fireEvent.change(screen.getByLabelText(/Email pour recevoir/), { target: { value: 'alex@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(send).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Confirmer la rétractation' }))
    expect(await screen.findByText(/accusé de réception vient de vous être envoyé/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Renoncer au contrat ici' }).length).toBeGreaterThan(0)
  })
})
