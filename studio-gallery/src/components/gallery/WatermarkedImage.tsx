'use client'

import { useEffect, useState } from 'react'

const WATERMARK_TEXT = 'Lumeriq Visuals'

/**
 * Displays an image with a single subtle "Lumeriq Visuals" watermark (canvas).
 * Used for on-screen previews; authorized downloads use the original URL separately.
 */
export function WatermarkedImage({
  src,
  alt = '',
  className = '',
  watermark = true,
  onRatio,
}: {
  src: string
  alt?: string
  className?: string
  watermark?: boolean
  onRatio?: (ratio: number) => void
}) {
  const [displaySrc, setDisplaySrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!src) return
    if (!watermark) {
      setDisplaySrc(src)
      return
    }

    let revoked: string | null = null
    let cancelled = false

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          setDisplaySrc(src)
          return
        }
        ctx.drawImage(img, 0, 0)

        // One faint, centred mark
        const size = Math.max(12, Math.round(canvas.width * 0.055))
        ctx.font = `500 ${size}px system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
        ctx.shadowBlur = size / 4
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
        ctx.fillText(WATERMARK_TEXT, canvas.width / 2, canvas.height / 2)

        canvas.toBlob(
          (blob) => {
            if (cancelled || !blob) {
              setDisplaySrc(src)
              return
            }
            const url = URL.createObjectURL(blob)
            revoked = url
            setDisplaySrc(url)
          },
          'image/jpeg',
          0.88
        )
      } catch {
        setDisplaySrc(src)
      }
    }
    img.onerror = () => {
      if (!cancelled) {
        setFailed(true)
        setDisplaySrc(src)
      }
    }
    img.src = src

    return () => {
      cancelled = true
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [src, watermark])

  if (!displaySrc) {
    return (
      <div
        className={`bg-neutral-200 animate-pulse ${className}`}
        aria-hidden
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      draggable={false}
      onLoad={(e) => {
        const { naturalWidth, naturalHeight } = e.currentTarget
        if (naturalHeight) onRatio?.(naturalWidth / naturalHeight)
      }}
      onContextMenu={watermark ? (e) => e.preventDefault() : undefined}
    />
  )
}
