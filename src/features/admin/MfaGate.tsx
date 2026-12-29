import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'

/** Double authentification (application de codes), obligatoire avant tout accès. */
export function MfaGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ ready: boolean; factorId?: string; qr?: string }>({ ready: false })
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    async function prepare() {
      if (!supabase) return
      const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (level.data?.currentLevel === 'aal2') return setState({ ready: true })
      const factors = await supabase.auth.mfa.listFactors()
      const verified = factors.data?.totp.find((factor) => factor.status === 'verified')
      if (verified) return setState({ ready: false, factorId: verified.id })
      // Un enrôlement abandonné bloquerait le suivant : on le retire.
      for (const factor of factors.data?.all ?? []) {
        if (factor.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: factor.id })
      }
      const enrolled = await supabase.auth.mfa.enroll({ factorType: 'totp' })
      if (enrolled.error) return setError('Impossible d’activer la double authentification. Vérifiez qu’elle est activée dans Supabase.')
      setState({ ready: false, factorId: enrolled.data.id, qr: enrolled.data.totp.qr_code })
    }
    void prepare()
  }, [])

  async function verify(event: FormEvent) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('Le code contient exactement 6 chiffres.')
    const result = await supabase!.auth.mfa.challengeAndVerify({ factorId: state.factorId!, code })
    if (result.error) return setError('Code refusé. Attendez le code suivant et vérifiez l’heure de votre téléphone.')
    setState({ ready: true })
  }

  if (state.ready) return <>{children}</>
  return (
    <form className="auth-form panel" onSubmit={verify} noValidate>
      <h2>Double authentification</h2>
      {state.qr ? (
        <>
          <p>Scannez ce code avec une application d’authentification, puis saisissez le code affiché.</p>
          <img src={state.qr} alt="Code QR d’activation" width={200} height={200} />
        </>
      ) : null}
      <label htmlFor="mfa-code">
        Code à 6 chiffres
        <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
          onChange={(event) => setCode(event.target.value)} />
      </label>
      {error ? <p role="alert" className="form-error">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!state.factorId}>Valider</button>
    </form>
  )
}
