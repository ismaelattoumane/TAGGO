import { createContext, useContext, useState, type ReactNode } from 'react'
import { adminFetch } from './adminApi'

/**
 * Toute modification passe par ici : confirmation, envoi, puis bouton
 * « Annuler » qui rejoue la valeur précédente quand c'est possible.
 */
export type AdminAction = {
  question: string
  action: string
  body: unknown
  undo?: { action: string; body: unknown }
  done: string
  after?: () => void
}

const ActionContext = createContext<(action: AdminAction) => void>(() => {})
export const useAdminAction = () => useContext(ActionContext)

export function ActionProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<AdminAction | null>(null)
  const [last, setLast] = useState<AdminAction | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  // Change après une annulation : les écrans relisent les valeurs du serveur.
  const [version, setVersion] = useState(0)

  async function send(item: AdminAction, action: string, body: unknown, done: string, undoable: boolean) {
    setBusy(true)
    try {
      await adminFetch(action, body)
      setMessage(done)
      setLast(undoable && item.undo ? item : null)
      item.after?.()
      if (!undoable) setVersion((current) => current + 1)
    } catch {
      setMessage('Action impossible. Réessayez.')
      setLast(null)
    }
    setBusy(false)
    setPending(null)
  }

  return (
    <ActionContext.Provider value={setPending}>
      <div key={version}>{children}</div>
      {pending ? (
        <div className="admin-overlay admin-overlay--center">
          <div className="panel admin-confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-question">
            <p id="confirm-question">{pending.question}</p>
            <div className="admin-row">
              <button type="button" className="primary-button" disabled={busy} autoFocus
                onClick={() => void send(pending, pending.action, pending.body, pending.done, true)}>
                Confirmer
              </button>
              <button type="button" className="ghost-button" disabled={busy} onClick={() => setPending(null)}>Abandonner</button>
            </div>
          </div>
        </div>
      ) : null}
      {message ? (
        <div className="admin-toast" role="status">
          <span>{message}</span>
          {last?.undo ? (
            <button type="button" className="ghost-button" disabled={busy}
              onClick={() => void send(last, last.undo!.action, last.undo!.body, 'Action annulée.', false)}>
              Annuler l’action
            </button>
          ) : null}
          <button type="button" className="ghost-button" aria-label="Fermer le message" onClick={() => setMessage('')}>×</button>
        </div>
      ) : null}
    </ActionContext.Provider>
  )
}
