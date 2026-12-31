const MAX_AVATAR_DATA_CHARS = 140_000
const AVATAR_SIZE_PX = 160

export function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('El archivo no es una imagen válida'))
      image.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = AVATAR_SIZE_PX
        canvas.height = AVATAR_SIZE_PX
        const ctx = canvas.getContext('2d')
        if (ctx === null) {
          reject(new Error('No se pudo procesar la imagen'))
          return
        }
        // Center-crop to a square before scaling cleanly to 160x160.
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        const sx = (image.naturalWidth - side) / 2
        const sy = (image.naturalHeight - side) / 2
        ctx.drawImage(image, sx, sy, side, side, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX)

        let dataUrl = canvas.toDataURL('image/webp', 0.82)
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.82)
        }
        if (dataUrl.length > MAX_AVATAR_DATA_CHARS) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65)
        }
        if (dataUrl.length > MAX_AVATAR_DATA_CHARS) {
          reject(new Error('La imagen sigue siendo demasiado pesada luego de comprimirla'))
          return
        }
        resolve(dataUrl)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
