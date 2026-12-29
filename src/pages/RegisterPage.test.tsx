import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RegisterPage } from './RegisterPage'

const signUp = vi.hoisted(() => vi.fn())
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ signUp }) }))

afterEach(cleanup)

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const next = () => fireEvent.click(screen.getByRole('button', { name: /Continuer|S’inscrire/ }))

describe('inscription en trois étapes', () => {
  it('dit précisément ce qui bloque, un champ à la fois', () => {
    render(<MemoryRouter><RegisterPage /></MemoryRouter>)
    next()
    expect(screen.getByRole('alert')).toHaveTextContent('Saisissez votre nom.')
    type(/appelez/, 'Alex')
    next()
    type(/email/i, 'alex.fr')
    next()
    expect(screen.getByRole('alert')).toHaveTextContent('Il manque le « @ »')
    type(/email/i, 'alex@exemple.fr')
    next()
    type(/^Choisissez un mot de passe/, 'abcdefgh')
    next()
    expect(screen.getByRole('alert')).toHaveTextContent('Il manque : une majuscule, un chiffre.')
    expect(signUp).not.toHaveBeenCalled()
  })
})
