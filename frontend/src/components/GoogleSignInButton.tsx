import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api/client'
import type { TokenEnvelope } from '../auth/store'
import { errorMessage } from '../lib/errors'

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? ''
const GSI_SCRIPT_ID = 'google-gsi-client'

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string
    callback: (response: { credential?: string }) => void
  }) => void
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black'
      size?: 'large' | 'medium' | 'small'
      text?: 'signin_with' | 'signup_with' | 'continue_with'
      width?: number
      locale?: string
    },
  ) => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId
      }
    }
  }
}

interface GoogleSignInButtonProps {
  mode: 'signin' | 'signup'
  onSuccess: (envelope: TokenEnvelope) => void
  onError: (message: string) => void
}

export function GoogleSignInButton({ mode, onSuccess, onError }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onSuccessRef = useRef(onSuccess)
  const onErrorRef = useRef(onError)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    onSuccessRef.current = onSuccess
    onErrorRef.current = onError
  }, [onSuccess, onError])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return
    let cancelled = false

    const setupButton = () => {
      if (cancelled || containerRef.current === null) return
      const gsi = window.google?.accounts?.id
      if (gsi === undefined) return

      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          const credential = response.credential
          if (!credential) {
            onErrorRef.current('No recibimos credenciales válidas de Google')
            return
          }
          setBusy(true)
          apiFetch<TokenEnvelope>('/auth/google', {
            method: 'POST',
            body: JSON.stringify({ credential }),
          })
            .then((envelope) => {
              onSuccessRef.current(envelope)
            })
            .catch((err: unknown) => {
              onErrorRef.current(errorMessage(err))
            })
            .finally(() => {
              setBusy(false)
            })
        },
      })

      containerRef.current.innerHTML = ''
      const width = Math.min(360, containerRef.current.offsetWidth || 320)
      gsi.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'signin_with',
        width,
        locale: 'es',
      })
    }

    if (window.google?.accounts?.id !== undefined) {
      setupButton()
      return () => {
        cancelled = true
      }
    }

    let script = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null
    if (script === null) {
      script = document.createElement('script')
      script.id = GSI_SCRIPT_ID
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }

    const handleLoad = () => setupButton()
    script.addEventListener('load', handleLoad)
    return () => {
      cancelled = true
      script?.removeEventListener('load', handleLoad)
    }
  }, [mode])

  if (!GOOGLE_CLIENT_ID) {
    return null
  }

  return (
    <div className="mt-4">
      <div className="relative my-3 flex items-center">
        <div className="flex-grow border-t border-[#C7C4D7]/60" />
        <span className="mx-3 shrink-0 text-xs font-medium text-[#767586]">o continuá con</span>
        <div className="flex-grow border-t border-[#C7C4D7]/60" />
      </div>
      <div
        ref={containerRef}
        className={`flex min-h-[42px] justify-center ${busy ? 'pointer-events-none opacity-60' : ''}`}
      />
    </div>
  )
}
