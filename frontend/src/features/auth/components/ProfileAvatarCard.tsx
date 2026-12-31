import { Camera, Trash2 } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'
import { initials, resizeImageToDataUrl } from '../domain/avatar.helpers'

interface ProfileAvatarCardProps {
  fullName: string
  avatarUrl: string | null
  isDemo: boolean
  onAvatarChange: (nextUrl: string | null) => void
  onError: (message: string | null) => void
  onClearNotice: () => void
}

export function ProfileAvatarCard({
  fullName,
  avatarUrl,
  isDemo,
  onAvatarChange,
  onError,
  onClearNotice,
}: ProfileAvatarCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file === undefined) return
    onError(null)
    onClearNotice()
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onError('Usá una imagen PNG, JPG o WebP')
      return
    }
    try {
      const resized = await resizeImageToDataUrl(file)
      onAvatarChange(resized)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo procesar la imagen')
    }
  }

  return (
    <div className="mt-5 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      {avatarUrl !== null ? (
        <img
          src={avatarUrl}
          alt="Foto de perfil"
          className="h-20 w-20 shrink-0 rounded-full border border-[#C7C4D7]/50 object-cover"
        />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] font-display text-2xl font-bold text-[#4648D4]">
          {initials(fullName)}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={isDemo}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-3.5 py-2 text-sm font-semibold text-[#171B26] transition-colors hover:bg-[#F2F3FF] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Camera size={16} aria-hidden="true" />
          Subir foto
        </button>
        {avatarUrl !== null && (
          <button
            type="button"
            disabled={isDemo}
            onClick={() => {
              onAvatarChange(null)
              onClearNotice()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFDAD6] px-3 py-2 text-sm font-semibold text-[#BA1A1A] transition-colors hover:bg-[#FFDAD6]/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={15} aria-hidden="true" />
            Quitar foto
          </button>
        )}
        <p className="w-full text-xs text-[#464554]">
          PNG, JPG o WebP. Se optimiza automáticamente en tu navegador.
        </p>
      </div>
    </div>
  )
}
