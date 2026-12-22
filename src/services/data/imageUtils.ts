/**
 * Client-side image compression for free-tier Spark plan (no Firebase Storage bucket needed).
 * Keeps base64 data URLs safely below Firestore's 1 MiB document limit.
 */

export const MAX_IMAGE_DATA_URL_CHARS = 650_000
export const MAX_VISION_IMAGE_CHARS = 350_000

export async function compressImageDataUrl(
  inputDataUrl: string,
  options: { maxEdgePx?: number; quality?: number; maxChars?: number } = {},
): Promise<string> {
  const maxEdgePx = options.maxEdgePx ?? 1200
  const quality = options.quality ?? 0.76
  const maxChars = options.maxChars ?? MAX_IMAGE_DATA_URL_CHARS

  if (!inputDataUrl.startsWith('data:image/')) {
    return inputDataUrl
  }
  if (inputDataUrl.length <= maxChars && typeof document === 'undefined') {
    return inputDataUrl
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    if (inputDataUrl.length > maxChars) {
      throw new Error(
        'Image is too large for free cloud sync (limit ~450 KB). Please pick a smaller image.',
      )
    }
    return inputDataUrl
  }

  const hasCanvasSupport = (() => {
    try {
      return Boolean(document.createElement('canvas').getContext('2d'))
    } catch {
      return false
    }
  })()

  if (!hasCanvasSupport) {
    if (inputDataUrl.length > maxChars) {
      throw new Error(
        'Image is too large for free cloud sync (limit ~450 KB). Please pick a smaller image.',
      )
    }
    return inputDataUrl
  }

  const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not read selected image file.'))
    img.src = inputDataUrl
  })

  const origW = loaded.naturalWidth || loaded.width || 1
  const origH = loaded.naturalHeight || loaded.height || 1

  let currentEdge = Math.min(maxEdgePx, Math.max(origW, origH))
  let currentQuality = quality

  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = currentEdge / Math.max(origW, origH)
    const width = Math.max(1, Math.round(origW * scale))
    const height = Math.max(1, Math.round(origH * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    ctx.drawImage(loaded, 0, 0, width, height)

    const encoded = canvas.toDataURL('image/webp', currentQuality)
    const fallbackJpeg =
      encoded.startsWith('data:image/webp') && encoded.length <= maxChars
        ? encoded
        : canvas.toDataURL('image/jpeg', currentQuality)

    if (fallbackJpeg.length <= maxChars) {
      return fallbackJpeg
    }
    currentEdge = Math.round(currentEdge * 0.72)
    currentQuality = Math.max(0.45, currentQuality - 0.12)
  }

  throw new Error(
    'Image exceeds the free cloud sync document size limit (~450 KB even after compression). Please crop or choose a smaller image.',
  )
}

export async function fileToCompressedDataUrl(
  file: File,
  options?: { maxEdgePx?: number; quality?: number; maxChars?: number },
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
  return compressImageDataUrl(rawDataUrl, options)
}
