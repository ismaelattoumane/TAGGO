import { readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Garde-fou de portabilité (Windows / macOS : systèmes de fichiers insensibles
 * à la casse). Deux modules qui ne diffèrent que par la casse (`CookieConsent.tsx`
 * et `cookieConsent.ts`) se résolvent l'un à la place de l'autre hors Linux :
 * `import './CookieConsent'` trouve alors `cookieConsent.ts` (extension `.ts`
 * essayée avant `.tsx`) et le composant est `undefined`. Linux (la CI) ne le voit pas.
 */
const root = resolve(__dirname, '..', '..')
const MODULE_EXTENSION = /\.(?:ts|tsx|js|jsx|mts|mjs)$/
const IGNORED = new Set(['node_modules', 'dist', '.git', '.kilo'])

function listModules(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory)) {
    if (IGNORED.has(entry)) continue
    const fullPath = join(directory, entry)
    if (statSync(fullPath).isDirectory()) files.push(...listModules(fullPath))
    else if (MODULE_EXTENSION.test(entry)) files.push(fullPath)
  }
  return files
}

describe('portabilité des noms de fichiers', () => {
  it('ne contient aucun module dont le nom ne diffère que par la casse ou l’extension', () => {
    const byStem = new Map<string, string[]>()
    for (const dir of ['src', 'api', 'tests']) {
      for (const file of listModules(resolve(root, dir))) {
        const path = relative(root, file).split('\\').join('/')
        const stem = path.replace(MODULE_EXTENSION, '').toLowerCase()
        byStem.set(stem, [...(byStem.get(stem) ?? []), path])
      }
    }
    const collisions = [...byStem.values()].filter((paths) => paths.length > 1)
    expect(collisions, collisions.map((paths) => paths.join('  <->  ')).join('\n')).toEqual([])
  })
})
