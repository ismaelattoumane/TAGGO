import { useEffect, type ReactNode } from 'react'

/** Panneau de détail qui s'ouvre sur le côté (plein écran sur mobile). */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="admin-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="admin-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="admin-row admin-row--between">
          <h2>{title}</h2>
          <button type="button" className="ghost-button" autoFocus onClick={onClose}>Fermer</button>
        </div>
        {children}
      </aside>
    </div>
  )
}
