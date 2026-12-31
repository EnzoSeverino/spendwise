import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PrivacyContext } from './privacy.context'

const PRIVACY_KEY = 'spendwise.privacy'

function readStoredPrivacy(): boolean {
  try {
    return localStorage.getItem(PRIVACY_KEY) === '1'
  } catch {
    return false
  }
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState<boolean>(readStoredPrivacy)

  const toggle = useCallback(() => {
    setHidden((prev) => {
      const next = !prev
      try {
        localStorage.setItem(PRIVACY_KEY, next ? '1' : '0')
      } catch {
        // Ignore storage quota/security errors.
      }
      return next
    })
  }, [])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PRIVACY_KEY) {
        setHidden(event.newValue === '1')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({ hidden, toggle }), [hidden, toggle])

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
}
