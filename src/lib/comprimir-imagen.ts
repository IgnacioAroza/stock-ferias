// Client-side image compression before uploading to Supabase Storage.
// Keeps the original format (JPEG/PNG/WEBP) so the file extension stays valid.

const MAX_SIDE = 1200
const QUALITY = 0.8
const OUTPUT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function cargarImagen(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen.')) }
    img.src = url
  })
}

/**
 * Resizes to MAX_SIDE on the long edge and re-encodes. Returns the original
 * file if compression fails or does not make it smaller.
 */
export async function comprimirImagen(file: File): Promise<File> {
  try {
    const type = OUTPUT_TYPES.includes(file.type) ? file.type : 'image/jpeg'
    const img = await cargarImagen(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * scale)
    const h = Math.round(img.naturalHeight * scale)

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, w, h)

    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, type, QUALITY))
    if (!blob || blob.size >= file.size) return file

    const base = file.name.replace(/\.[^.]+$/, '') || 'foto'
    return new File([blob], `${base}.${EXT_BY_TYPE[type]}`, { type, lastModified: Date.now() })
  } catch {
    return file
  }
}
