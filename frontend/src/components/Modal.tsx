import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
}

export function Modal({ title, onClose, children }: ModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        className="sw-backdrop-in absolute inset-0 cursor-default bg-[#171B26]/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sw-modal-in relative w-full max-w-md rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-lg"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#171B26]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 text-[#464554] transition-colors hover:bg-[#F2F3FF] md:h-auto md:w-auto"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}
