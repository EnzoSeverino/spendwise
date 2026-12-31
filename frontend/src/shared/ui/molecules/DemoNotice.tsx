import { Link } from 'react-router-dom'

interface DemoNoticeProps {
  /** Renders nothing outside a demo session. */
  isDemo: boolean
}

/**
 * D11 in-modal demo guidance. Pure molecule so `shared/ui` stays independent of
 * auth state. Information tones (the top banner's), never the error palette.
 */
export function DemoNotice({ isDemo }: DemoNoticeProps) {
  if (!isDemo) return null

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
