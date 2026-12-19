import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Depuis le 30 mai 2026, Supabase n'accorde plus automatiquement `anon`,
 * `authenticated` ni `service_role` sur les nouveaux objets de `public`. Un objet
 * créé sans GRANT explicite donne un 403 (42501) sur un projet récent.
 *
 * Ce test échoue si une migration crée une table, une vue ou une fonction sans que
 * ses droits soient écrits quelque part dans les migrations.
 */
const MIGRATIONS = resolve(__dirname, '../../supabase/migrations')
const sql = readdirSync(MIGRATIONS)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => readFileSync(resolve(MIGRATIONS, file), 'utf8'))
  .join('\n')
  // Les commentaires ne comptent pas comme des droits.
  .replace(/--[^\n]*/g, '')

function names(pattern: RegExp): Set<string> {
  return new Set([...sql.matchAll(pattern)].map((match) => String(match[1]).toLowerCase()))
}

const created = {
  relations: names(/create\s+(?:or\s+replace\s+)?(?:table|view)\s+(?:if\s+not\s+exists\s+)?public\.([a-z_0-9]+)/gi),
  functions: names(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z_0-9]+)\s*\(/gi),
}
const dropped = {
  relations: names(/drop\s+(?:table|view)\s+(?:if\s+exists\s+)?public\.([a-z_0-9]+)/gi),
  functions: names(/drop\s+function\s+(?:if\s+exists\s+)?public\.([a-z_0-9]+)\s*\(/gi),
}

function hasRelationGrant(name: string): boolean {
  const pattern = new RegExp(`grant\\b[^;]*\\bon\\s+(?:table\\s+)?public\\.${name}\\b[^;]*\\bto\\b[^;]*service_role`, 'i')
  return pattern.test(sql)
}

function hasFunctionRights(name: string): boolean {
  return new RegExp(`revoke\\s+all\\s+on\\s+function\\s+public\\.${name}\\s*\\(`, 'i').test(sql)
}

describe('droits explicites de l’API de données', () => {
  it('chaque table et vue de public a un GRANT explicite pour service_role', () => {
    const missing = [...created.relations].filter((name) => !dropped.relations.has(name) && !hasRelationGrant(name))
    expect(missing, `GRANT manquant pour : ${missing.join(', ')}`).toEqual([])
  })

  it('chaque fonction de public a ses droits écrits (REVOKE ALL puis GRANT EXECUTE)', () => {
    const missing = [...created.functions].filter((name) => !dropped.functions.has(name) && !hasFunctionRights(name))
    expect(missing, `droits manquants pour : ${missing.join(', ')}`).toEqual([])
  })

  it('retire à anon tout droit sur profiles et à authenticated le DELETE', () => {
    // Dernier mot : la migration de durcissement vient après le GRANT d'origine.
    const anonRevoke = sql.search(/revoke\s+all\s+on\s+table\s+public\.profiles\s+from\s+anon\s*;/i)
    const authDeleteRevoke = sql.search(/revoke\s+delete\s+on\s+table\s+public\.profiles\s+from\s+authenticated\s*;/i)
    const lastAnonGrant = sql.lastIndexOf('grant select, insert, update, delete on table public.profiles to anon')
    const lastAuthGrant = sql.lastIndexOf('grant select, insert, update, delete on table public.profiles to authenticated')

    expect(anonRevoke, 'REVOKE ALL pour anon manquant').toBeGreaterThan(lastAnonGrant)
    expect(authDeleteRevoke, 'REVOKE DELETE pour authenticated manquant').toBeGreaterThan(lastAuthGrant)
  })

  it('n’utilise jamais un GRANT global qui annulerait les REVOKE de durcissement', () => {
    expect(sql).not.toMatch(/grant\b[^;]*\bon\s+all\s+(?:tables|functions|sequences)\s+in\s+schema\s+public/i)
  })
})
