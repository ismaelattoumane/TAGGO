import { describe, expect, it } from 'vitest'
import { assertTestModeKey, isRenewalConfigured, isServerDatabaseConfigured, isStripeConfigured, readServerEnv } from '../../../api/_lib/env'

const TEST_ENV = {
  STRIPE_SECRET_KEY: 'sk_test_placeholder',
  STRIPE_WEBHOOK_SECRET: 'whsec_placeholder',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-placeholder',
  SUPABASE_ANON_KEY: 'anon-placeholder',
  APP_URL: 'https://taggo.test',
}

describe('readServerEnv', () => {
  it('lit les variables serveur sans valeur par défaut', () => {
    expect(readServerEnv(TEST_ENV as NodeJS.ProcessEnv)).toEqual({
      stripeSecretKey: 'sk_test_placeholder',
      stripeWebhookSecret: 'whsec_placeholder',
      supabaseUrl: 'https://project.supabase.co',
      supabaseServiceRoleKey: 'service-role-placeholder',
      supabaseAnonKey: 'anon-placeholder',
      appUrl: 'https://taggo.test',
      emailProviderName: undefined,
      emailProviderApiKey: undefined,
      cronSecret: undefined,
    })
  })

  it('lit le secret des tâches planifiées côté serveur', () => {
    expect(readServerEnv({ CRON_SECRET: 'cron-placeholder' } as NodeJS.ProcessEnv).cronSecret)
      .toBe('cron-placeholder')
  })

  it('accepte VITE_SUPABASE_URL en repli', () => {
    const env = readServerEnv({ VITE_SUPABASE_URL: 'https://fallback.supabase.co' } as NodeJS.ProcessEnv)
    expect(env.supabaseUrl).toBe('https://fallback.supabase.co')
  })

  it('ne manufacture aucune valeur manquante', () => {
    const env = readServerEnv({} as NodeJS.ProcessEnv)
    expect(env.stripeSecretKey).toBeUndefined()
    expect(env.stripeWebhookSecret).toBeUndefined()
    expect(env.supabaseServiceRoleKey).toBeUndefined()
  })
})

describe('assertTestModeKey', () => {
  it('accepte une clé de test', () => {
    expect(() => assertTestModeKey('sk_test_abc123')).not.toThrow()
  })

  it('refuse toute clé live', () => {
    expect(() => assertTestModeKey('sk_live_abc123')).toThrow('stripe_live_key_not_allowed')
  })

  it('refuse une clé vide ou d’un autre format', () => {
    expect(() => assertTestModeKey('')).toThrow()
    expect(() => assertTestModeKey('rk_test_abc123')).toThrow()
    expect(() => assertTestModeKey('sk_test')).toThrow()
  })

  it('ne peut pas être contournée par une clé commençant par sk_test_', () => {
    // `sk_test_` est le seul préfixe accepté : une clé live ne peut pas le porter.
    expect(() => assertTestModeKey('sk_live_sk_test_fake')).toThrow('stripe_live_key_not_allowed')
  })
})

describe('isStripeConfigured', () => {
  it('exige la clé secrète ET le secret de webhook', () => {
    expect(isStripeConfigured(readServerEnv(TEST_ENV as NodeJS.ProcessEnv))).toBe(true)
    expect(
      isStripeConfigured(readServerEnv({ STRIPE_SECRET_KEY: 'sk_test_x' } as NodeJS.ProcessEnv)),
    ).toBe(false)
    expect(
      isStripeConfigured(readServerEnv({ STRIPE_WEBHOOK_SECRET: 'whsec_x' } as NodeJS.ProcessEnv)),
    ).toBe(false)
  })
})

describe('isServerDatabaseConfigured', () => {
  it('exige URL et clé de service', () => {
    expect(isServerDatabaseConfigured(readServerEnv(TEST_ENV as NodeJS.ProcessEnv))).toBe(true)
    expect(isServerDatabaseConfigured(readServerEnv({} as NodeJS.ProcessEnv))).toBe(false)
  })
})

describe('isRenewalConfigured', () => {
  const stripe = { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x' }

  it('exige Stripe configuré et un Price ID bien formé', () => {
    const ok = readServerEnv({ ...stripe, STRIPE_RENEWAL_PRICE_ID: 'price_1AbCdEf' } as NodeJS.ProcessEnv)
    expect(isRenewalConfigured(ok)).toBe(true)
  })

  it('reste indisponible sans Price ID', () => {
    expect(isRenewalConfigured(readServerEnv(stripe as NodeJS.ProcessEnv))).toBe(false)
  })

  it('refuse un identifiant qui n’est pas un Price (produit, secret, texte libre)', () => {
    for (const value of ['prod_123', 'sk_test_x', 'price_', 'price 123', '10 euros']) {
      const env = readServerEnv({ ...stripe, STRIPE_RENEWAL_PRICE_ID: value } as NodeJS.ProcessEnv)
      expect(isRenewalConfigured(env), value).toBe(false)
    }
  })

  it('reste indisponible si Stripe lui-même n’est pas configuré', () => {
    const env = readServerEnv({ STRIPE_RENEWAL_PRICE_ID: 'price_1AbCdEf' } as NodeJS.ProcessEnv)
    expect(isRenewalConfigured(env)).toBe(false)
  })
})
