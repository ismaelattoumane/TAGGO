import { afterEach, describe, expect, it, vi } from 'vitest'
import { STATUS_BY_CODE, failureFromError } from '../../../api/_lib/errors'

afterEach(() => vi.restoreAllMocks())

describe('failureFromError', () => {
  it('restitue le code de paiement levé par une fonction SQL', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = failureFromError(new Error('variant_unavailable'), 'test')

    expect(response.status).toBe(STATUS_BY_CODE.variant_unavailable)
    expect(response.body).toMatchObject({ ok: false, code: 'variant_unavailable' })
  })

  it('transforme une erreur inconnue en server_error sans fuite du message', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = failureFromError(new Error('relation "orders" does not exist (secret)'), 'test')

    expect(response.status).toBe(500)
    expect(JSON.stringify(response.body)).not.toContain('secret')
    expect(response.body).toMatchObject({ ok: false, code: 'server_error' })
    expect(log).toHaveBeenCalled()
  })

  it('ne confond pas une propriété d’Object avec un code', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(failureFromError(new Error('toString'), 'test').body).toMatchObject({ code: 'server_error' })
  })

  it('gère une valeur levée qui n’est pas une Error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(failureFromError('boom', 'test').status).toBe(500)
  })
})
