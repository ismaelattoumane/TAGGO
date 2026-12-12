// Ajoute l'extension `.js` aux imports relatifs du code exécuté côté serveur
// (api/** hors tests + les modules de src/ qu'ils importent, transitivement).
// Vercel compile chaque fichier en ESM (package.json "type": "module") : Node
// exige alors des chemins explicites. TypeScript (moduleResolution "bundler"),
// Vite et Vitest résolvent `./x.js` vers `./x.ts`.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const SPEC = /(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]*|\.{1,2})\2/g
const CANDIDATES = ['.ts', '.tsx', '/index.ts', '/index.tsx']

export function listApiFiles(dir = join(root, 'api')) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...listApiFiles(full))
    else if (entry.endsWith('.ts') && !entry.endsWith('.test.ts')) out.push(full)
  }
  return out
}

export function resolveSpecifier(fromFile, spec) {
  if (/\.(?:js|mjs|json)$/.test(spec)) return { file: resolve(dirname(fromFile), spec), spec }
  const base = resolve(dirname(fromFile), spec)
  for (const suffix of CANDIDATES) {
    if (existsSync(base + suffix) && statSync(base + suffix).isFile()) {
      const target = base + suffix
      const isIndex = suffix.startsWith('/')
      const rewritten = (isIndex ? `${spec.replace(/\/$/, '')}/index` : spec) + '.js'
      return { file: target, spec: rewritten, tsx: target.endsWith('.tsx') }
    }
  }
  return null
}

export function closure(entries) {
  const seen = new Set()
  const queue = [...entries]
  while (queue.length) {
    const file = queue.pop()
    if (seen.has(file) || !/\.tsx?$/.test(file)) continue
    seen.add(file)
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(SPEC)) {
      const resolved = resolveSpecifier(file, match[3])
      if (resolved) queue.push(resolved.file)
    }
  }
  return [...seen]
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('add-esm-extensions.mjs')) {
  let changed = 0
  for (const file of closure(listApiFiles())) {
    const source = readFileSync(file, 'utf8')
    const next = source.replace(SPEC, (whole, prefix, quote, spec) => {
      const resolved = resolveSpecifier(file, spec)
      if (!resolved) throw new Error(`Import introuvable : ${spec} dans ${relative(root, file)}`)
      if (resolved.tsx) throw new Error(`Module .tsx dans le code serveur : ${spec} (${relative(root, file)})`)
      return `${prefix}${quote}${resolved.spec}${quote}`
    })
    if (next !== source) {
      writeFileSync(file, next)
      changed += 1
    }
  }
  console.log(`${changed} fichier(s) modifié(s)`)
}
