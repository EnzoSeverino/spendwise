import { useEffect, useState } from 'react'

/** Returns true once `isPending` stays active longer than `delayMs` (cold-start hint). */
export function useSlowLoading(isPending: boolean, delayMs = 3000): boolean {
  const [delayed, setDelayed] = useState(false)

  useEffect(() => {
    if (!isPending) return
    const timer = setTimeout(() => setDelayed(true), delayMs)
    return () => {
      clearTimeout(timer)
      setDelayed(false)
    }
  }, [isPending, delayMs])

  return isPending && delayed
}
