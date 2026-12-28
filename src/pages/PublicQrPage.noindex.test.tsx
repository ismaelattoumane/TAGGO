import { readFileSync } from 'node:fs'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PublicQrPage } from './PublicQrPage'

const robots = () => document.querySelector('meta[name="robots"]')?.getAttribute('content')

describe('indexation des pages TAGGO', () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<meta name="robots" content="index, follow"><link rel="canonical" href="https://taggo.space/">'
  })
  afterEach(() => {
    cleanup()
    document.head.innerHTML = ''
  })

  it('pose noindex et retire le canonique de l’accueil, puis les restaure', () => {
    const view = render(
      <MemoryRouter initialEntries={['/t/TGG-ABC1234']}>
        <Routes>
          <Route path="/t/:tag" element={<PublicQrPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(robots()).toBe('noindex, nofollow')
    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
    view.unmount()
    expect(robots()).toBe('index, follow')
    expect(document.querySelector('link[rel="canonical"]')).not.toBeNull()
  })

  it('envoie aussi l’en-tête X-Robots-Tag et laisse les robots le lire', () => {
    const headers = JSON.parse(readFileSync('vercel.json', 'utf8')).headers
    expect(headers.find((h: { source: string }) => h.source === '/t/(.*)')?.headers).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex, nofollow',
    })
    expect(readFileSync('public/robots.txt', 'utf8')).not.toMatch(/^Disallow: \/t/m)
  })
})
