import { useEffect, useRef } from 'react'

/** Bandeau toujours visible : l'en-tête se place dessous grâce à `--announcement-h`. */
export function AnnouncementBar({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const root = document.documentElement
    const measure = () => root.style.setProperty('--announcement-h', `${ref.current?.offsetHeight ?? 0}px`)
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      root.style.removeProperty('--announcement-h')
    }
  }, [text])

  return <p ref={ref} className="announcement" role="status">{text}</p>
}
