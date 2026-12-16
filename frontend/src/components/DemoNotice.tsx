import { Link } from 'react-router-dom'
import { useAuth } from '../auth/store'

/**
 * D11 in-modal demo guidance. Reads the auth store itself and renders nothing
 * outside a demo session, so modals can drop it in without threading a new
 * conditional. Information tones (the top banner's), never the error palette.
 */
export function DemoNotice() {
  const { user } = useAuth()
  if (user?.is_demo !== true) return null

  return (
    <div className="rounded-lg border border-[#E1E0FF] bg-[#E1E0FF] px-3 py-2 text-sm text-[#2F2EBE]">
      Modo Demo:{' '}
      <Link to="/register" className="font-semibold underline">
        creá tu cuenta gratis
      </Link>{' '}
      para guardar cambios
    </div>
  )
}
