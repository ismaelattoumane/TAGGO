import { describe, expect, it } from 'vitest'
import { matchRoutes } from 'react-router-dom'
import { isAdminHost } from '../lib/productionHost'
import { adminRoutes } from './adminRoutes'

describe('admin.taggo.space', () => {
  it('reconnaît seulement un hôte admin', () => {
    expect(isAdminHost('admin.taggo.space')).toBe(true)
    expect(isAdminHost('taggo.space')).toBe(false)
  })

  it('ne connaît que la racine : toute autre adresse y renvoie', () => {
    expect(matchRoutes(adminRoutes, '/')?.[0]?.route.path).toBe('/')
    for (const path of ['/dashboard', '/shop', '/login', '/admin', '/t/TGG-1']) {
      expect(matchRoutes(adminRoutes, path)?.[0]?.route.path).toBe('*')
    }
  })
})
