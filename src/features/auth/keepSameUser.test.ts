import { describe, expect, it } from 'vitest'
import type { AuthUser } from './authTypes'
import { keepSameUser } from './keepSameUser'

const USER = { id: 'u1', email: 'a@example.test' } as unknown as AuthUser

describe('keepSameUser', () => {
  it('conserve l’objet précédent quand le contenu est identique (retour sur l’onglet)', () => {
    const previous = USER
    const next = { ...USER } as AuthUser

    expect(keepSameUser(next)(previous)).toBe(previous)
  })

  it('prend le nouvel objet quand un champ change', () => {
    const next = { ...USER, email: 'b@example.test' } as AuthUser

    expect(keepSameUser(next)(USER)).toBe(next)
  })

  it('gère la connexion et la déconnexion', () => {
    expect(keepSameUser(USER)(null)).toBe(USER)
    expect(keepSameUser(null)(USER)).toBeNull()
    expect(keepSameUser(null)(null)).toBeNull()
  })
})
