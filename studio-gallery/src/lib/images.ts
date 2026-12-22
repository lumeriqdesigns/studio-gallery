export type Focus = { x: number; y: number }

export const DEFAULT_FOCUS: Focus = { x: 50, y: 40 }

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image format cannot be read by your browser. Try JPG, PNG or WebP.')) }
    img.src = url
  })
}

function draw(img: HTMLImageElement, maxSize: number) {
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas not supported')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return { canvas, ctx }
}

export async function resizeImage(file: Blob, maxSize: number, quality = 0.82): Promise<Blob> {
  const { canvas } = draw(await loadImage(file), maxSize)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Resize failed'))), 'image/jpeg', quality)
  )
}

/**
 * Estimates where the subject is, as percentages for CSS object-position.
 * Weighs detail (edges) and skin-like colour, with a slight preference for the upper part.
 * It is a heuristic, so the studio can always correct it by tapping the preview.
 */
export async function detectFocus(file: Blob): Promise<Focus> {
  const { canvas, ctx } = draw(await loadImage(file), 96)
  const { width: w, height: h } = canvas
  const d = ctx.getImageData(0, 0, w, h).data
  const luma = (i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]

  let sx = 0, sy = 0, total = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4
      const edge = Math.abs(luma(i + 4) - luma(i - 4)) + Math.abs(luma(i + w * 4) - luma(i - w * 4))
      // Chroma range covers light through dark skin tones.
      const cb = 128 - 0.169 * d[i] - 0.331 * d[i + 1] + 0.5 * d[i + 2]
      const cr = 128 + 0.5 * d[i] - 0.419 * d[i + 1] - 0.081 * d[i + 2]
      const skin = cb > 77 && cb < 127 && cr > 137 && cr < 173 ? 60 : 0
      const weight = Math.pow(edge + skin, 2) * (1.3 - 0.6 * (y / h))
      sx += x * weight
      sy += y * weight
      total += weight
    }
  }
  if (!total) return DEFAULT_FOCUS
  const pct = (v: number) => Math.round(Math.min(90, Math.max(10, v * 100)))
  return { x: pct(sx / total / w), y: pct(sy / total / h) }
}
