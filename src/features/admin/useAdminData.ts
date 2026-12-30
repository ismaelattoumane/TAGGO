import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from './adminApi'

export function useAdminData<T>(action: string, query = '') {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState(false)
  const load = useCallback(() => {
    adminFetch<T>(action, undefined, query)
      .then(setData)
      .catch(() => setError(true))
  }, [action, query])
  useEffect(load, [load])
  return { data, error, load }
}

export const date = (value: string | null | undefined) => (value ? new Date(value).toLocaleDateString('fr-FR') : '—')
