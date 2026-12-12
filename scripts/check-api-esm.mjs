// Simule le runtime Vercel : compile api/ en ESM (un .js par fichier, imports
// inchangés) puis importe chaque point d'entrée avec Node. Échoue sur le moindre
// ERR_MODULE_NOT_FOUND (import sans extension) ou si l'export par défaut n'est
// pas une fonction.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const out = mkdtempSync(join(tmpdir(), 'taggo-api-esm-'))
const ENTRIES = [
  'api/analytics.js',
  'api/cron/reconcile-paid-orders.js',
  'api/orders/status.js',
  'api/sitemap.js',
  'api/stripe.js',
  'api/subscriptions.js',
]

try {
  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '-p', join(root, 'tsconfig.api.json'),
      '--noEmit', 'false',
      '--allowImportingTsExtensions', 'false',
      '--outDir', out,
      '--rootDir', root,
      '--tsBuildInfoFile', join(out, '.tsbuildinfo'),
    ],
    { stdio: 'inherit' },
  )
  writeFileSync(join(out, 'package.json'), '{"type":"module"}')
  symlinkSync(join(root, 'node_modules'), join(out, 'node_modules'), 'junction')

  let failed = 0
  for (const entry of ENTRIES) {
    try {
      const mod = await import(pathToFileURL(join(out, entry)).href)
      if (typeof mod.default !== 'function') throw new Error('export par défaut absent ou non fonction')
      console.log(`OK    ${entry}`)
    } catch (error) {
      failed += 1
      console.error(`ECHEC ${entry} : ${error.code ?? ''} ${String(error.message).split('\n')[0]}`)
    }
  }
  if (failed > 0) process.exitCode = 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
