'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Heart,
} from 'lucide-react'
import type { Gallery, Photo } from '@/types/database'
import { PRINT_PRODUCTS } from '@/types/database'
import { formatCurrency } from '@/lib/utils'
import { WatermarkedImage } from '@/components/gallery/WatermarkedImage'
import { MasonryGrid } from '@/components/gallery/MasonryGrid'
import { DEFAULT_FOCUS } from '@/lib/images'

type SignedPhotoAssets = Record<string, { preview: string; original: string; marked?: boolean }>

type CartItem = {
  photoId: string
  productId: string
  productName: string
  price: number
  quantity: number
}

let fallbackVisitorId = ''

/** A random ID kept in this browser, so a returning visitor is not counted twice. */
function getVisitorId(): string {
  try {
    const saved = localStorage.getItem('gallery-visitor')
    if (saved) return saved
  } catch { /* Storage may be disabled. */ }
  fallbackVisitorId ||= crypto.randomUUID()
  try { localStorage.setItem('gallery-visitor', fallbackVisitorId) } catch { /* Kept for this page view. */ }
  return fallbackVisitorId
}

function loadDownloadedIds(slug: string): Set<string> {
  try {
    const raw = localStorage.getItem(`gallery-dl-${slug}`)
    if (!raw) return new Set()
    const arr = JSON.parse(raw) as string[]
    return new Set(Array.isArray(arr) ? arr : [])
  } catch {
    return new Set()
  }
}

function saveDownloadedIds(slug: string, ids: Set<string>) {
  try { localStorage.setItem(`gallery-dl-${slug}`, JSON.stringify([...ids])) } catch { /* Server-side limits remain authoritative. */ }
}

export function ClientGallery({
  gallery,
  photos,
  requiresPassword,
}: {
  gallery: Gallery
  photos: Photo[]
  requiresPassword: boolean
}) {
  const [unlocked, setUnlocked] = useState(!requiresPassword)
  const [signedAssets, setSignedAssets] = useState<SignedPhotoAssets>({})
  const [galleryAccessToken, setGalleryAccessToken] = useState('')
  const [assetsLoading, setAssetsLoading] = useState(!requiresPassword)
  const [password, setPassword] = useState('')
  const [pwError, setPwError] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [coverUrl, setCoverUrl] = useState('')
  const [ratios, setRatios] = useState<Record<string, number>>({})
  const [touchX, setTouchX] = useState<number | null>(null)
  const allowDownloads = gallery.allow_downloads === true
  const maxDownloads =
    gallery.max_downloads != null && gallery.max_downloads > 0
      ? gallery.max_downloads
      : null
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [favoritesRestored, setFavoritesRestored] = useState(false)
  const [selectionLocked, setSelectionLocked] = useState(gallery.selections_locked === true)
  const [selectionNotes, setSelectionNotes] = useState('')
  const [selectionSubmitting, setSelectionSubmitting] = useState(false)
  const [selectionMessage, setSelectionMessage] = useState<string | null>(null)
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set())
  const [dlMessage, setDlMessage] = useState<string | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [showCart, setShowCart] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)

  // Proofing (downloads off): watermark previews. Downloads on: clean previews.
  const showWatermark = !allowDownloads
  const forSale = PRINT_PRODUCTS.filter((p) => gallery.paid_products?.includes(p.id))
  const [section, setSection] = useState('')
  const sections = [...new Set(photos.map((p) => p.section).filter(Boolean))] as string[]
  const visible = section ? photos.filter((p) => p.section === section) : photos

  const recordActivity = (data: { kind: 'view' | 'favorite'; photoId?: string; on?: boolean }) => {
    if (!galleryAccessToken) return
    // Statistics must never get in the client's way, so failures are ignored.
    fetch('/api/gallery-activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, accessToken: galleryAccessToken, visitorId: getVisitorId() }),
    }).catch(() => {})
  }

  useEffect(() => {
    let cancelled = false
    const key = `gallery-assets-${gallery.slug}`
    const loadAssets = async () => {
      try {
        const cached = sessionStorage.getItem(key)
        if (cached) {
          const parsed = JSON.parse(cached) as { assets: SignedPhotoAssets; cover?: string; accessToken: string; expiresAt: number }
          if (parsed.expiresAt > Date.now() && parsed.accessToken) {
            setSignedAssets(parsed.assets)
            setCoverUrl(parsed.cover || '')
            setGalleryAccessToken(parsed.accessToken)
            if (requiresPassword) setUnlocked(true)
            setAssetsLoading(false)
            return
          }
        }
      } catch {
        try { sessionStorage.removeItem(key) } catch { /* Storage may be disabled. */ }
      }

      if (requiresPassword) {
        setAssetsLoading(false)
        return
      }

      setAssetsLoading(true)
      try {
        const response = await fetch('/api/gallery-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: gallery.slug }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Unable to load gallery images.')
        if (!cancelled) {
          const assets = (result.assets || {}) as SignedPhotoAssets
          setSignedAssets(assets)
          setCoverUrl(result.cover || '')
          setGalleryAccessToken(result.accessToken || '')
          sessionStorage.setItem(key, JSON.stringify({ assets, cover: result.cover, accessToken: result.accessToken, expiresAt: result.expiresAt }))
        }
      } catch (error) {
        if (!cancelled) setSelectionMessage(error instanceof Error ? error.message : 'Unable to load gallery images.')
      } finally {
        if (!cancelled) setAssetsLoading(false)
      }
    }
    loadAssets()
    return () => { cancelled = true }
  }, [gallery.slug, requiresPassword])

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(`gallery-favourites-${gallery.slug}`)
      if (stored) {
        const ids = JSON.parse(stored) as string[]
        if (Array.isArray(ids)) setFavorites(new Set(ids.filter((id) => photos.some((photo) => photo.id === id))))
      }
    } catch {
      try { sessionStorage.removeItem(`gallery-favourites-${gallery.slug}`) } catch { /* Storage may be disabled. */ }
    }
    setFavoritesRestored(true)
  }, [gallery.slug, photos])

  useEffect(() => {
    if (!favoritesRestored) return
    try {
      sessionStorage.setItem(`gallery-favourites-${gallery.slug}`, JSON.stringify([...favorites]))
    } catch { /* Favourites remain available for this page view. */ }
  }, [favorites, favoritesRestored, gallery.slug])

  useEffect(() => {
    setDownloadedIds(loadDownloadedIds(gallery.slug))
  }, [gallery.slug])

  const remainingDownloads =
    maxDownloads != null
      ? Math.max(0, maxDownloads - downloadedIds.size)
      : null

  const tryUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!requiresPassword) return
    setAssetsLoading(true)
    setPwError(false)
    try {
      const response = await fetch('/api/gallery-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: gallery.slug, password }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Incorrect password.')
      const assets = (result.assets || {}) as SignedPhotoAssets
      setSignedAssets(assets)
      setCoverUrl(result.cover || '')
      setGalleryAccessToken(result.accessToken || '')
      try {
        sessionStorage.setItem(`gallery-assets-${gallery.slug}`, JSON.stringify({ assets, cover: result.cover, accessToken: result.accessToken, expiresAt: result.expiresAt }))
      } catch {
        // Gallery remains available for this page view when session storage is disabled.
      }
      setUnlocked(true)
    } catch {
      setPwError(true)
    } finally {
      setAssetsLoading(false)
    }
  }

  useEffect(() => {
    recordActivity({ kind: 'view' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryAccessToken])

  const toggleFav = (id: string) => {
    recordActivity({ kind: 'favorite', photoId: id, on: !favorites.has(id) })
    if (selectionLocked) return
    setFavorites((prev) => {
      const next = new Set<string>(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const submitSelections = async () => {
    if (favorites.size === 0 || selectionLocked || selectionSubmitting) return
    setSelectionSubmitting(true)
    setSelectionMessage(null)
    try {
      const response = await fetch('/api/gallery-selections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: gallery.slug, photoIds: [...favorites], notes: selectionNotes, accessToken: galleryAccessToken }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to submit selections.')
      if (result.selectionsLocked) setSelectionLocked(true)
      setSelectionMessage(result.message || 'Your photo selections have been submitted successfully. Thank you!')
    } catch (error) {
      setSelectionMessage(error instanceof Error ? error.message : 'Unable to submit selections. Please try again.')
    } finally {
      setSelectionSubmitting(false)
    }
  }

  const addToCart = (photoId: string, productId: string) => {
    const product = PRINT_PRODUCTS.find((p) => p.id === productId)
    if (!product) return
    setCart((prev) => {
      const existing = prev.find(
        (c) => c.photoId === photoId && c.productId === productId
      )
      if (existing) {
        return prev.map((c) =>
          c.photoId === photoId && c.productId === productId
            ? { ...c, quantity: c.quantity + 1 }
            : c
        )
      }
      return [
        ...prev,
        {
          photoId,
          productId,
          productName: product.name,
          price: product.price,
          quantity: 1,
        },
      ]
    })
    setShowCart(true)
  }

  const canDownloadPhoto = (photoId: string) => {
    if (!allowDownloads) return false
    if (downloadedIds.has(photoId)) return true // already counted, allow re-download
    if (maxDownloads == null) return true
    return downloadedIds.size < maxDownloads
  }

  const recordDownload = (photoId: string) => {
    setDownloadedIds((prev) => {
      if (prev.has(photoId)) return prev
      const next = new Set<string>(prev)
      next.add(photoId)
      saveDownloadedIds(gallery.slug, next)
      return next
    })
  }

  const downloadPhoto = async (photo: Photo) => {
    if (!allowDownloads) {
      setDlMessage('Downloads are not enabled for this gallery.')
      return
    }
    if (!canDownloadPhoto(photo.id)) {
      setDlMessage(
        `Download limit reached (${maxDownloads} photo${maxDownloads === 1 ? '' : 's'}). Contact Lumeriq Visuals if you need more.`
      )
      return
    }
    const filename = photo.file_name || photo.storage_path.split('/').pop() || 'photo.jpg'
    let downloadUrl = ''

    try {
      const accessResponse = await fetch('/api/gallery-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: gallery.slug, photoId: photo.id, accessToken: galleryAccessToken, visitorId: getVisitorId() }),
      })
      const accessResult = await accessResponse.json()
      if (!accessResponse.ok || !accessResult.url) {
        setDlMessage(accessResult.error || 'The secure download link has expired. Refresh the gallery and try again.')
        return
      }
      downloadUrl = accessResult.url

      // Fetch as blob so the browser saves the file instead of opening it
      // (avoids long-press-to-save on mobile Safari / Chrome)
      const res = await fetch(downloadUrl, { mode: 'cors', credentials: 'omit' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = filename
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // Revoke after a short delay so the download can start
      setTimeout(() => URL.revokeObjectURL(objectUrl), 2000)
      recordDownload(photo.id)
      setDlMessage(null)
    } catch {
      // Fallback: open in new tab if blob download fails (e.g. CORS)
      if (downloadUrl) {
        const a = document.createElement('a')
        a.href = downloadUrl
        a.download = filename
        a.target = '_blank'
        a.rel = 'noopener'
        a.click()
        recordDownload(photo.id)
        setDlMessage(null)
      } else {
        setDlMessage('The secure download could not be prepared. Please try again.')
      }
    }
  }

  const downloadAll = async () => {
    if (!allowDownloads) {
      setDlMessage('Downloads are not enabled for this gallery.')
      return
    }
    let newCount = 0
    for (const photo of photos) {
      if (!downloadedIds.has(photo.id)) {
        if (maxDownloads != null && downloadedIds.size + newCount >= maxDownloads) continue
        newCount++
      }
      await downloadPhoto(photo)
      await new Promise((r) => setTimeout(r, 400))
    }
  }

  const downloadFavorites = async () => {
    if (!allowDownloads) return
    const favPhotos = photos.filter((p) => favorites.has(p.id))
    for (const photo of favPhotos) {
      if (!canDownloadPhoto(photo.id) && !downloadedIds.has(photo.id)) {
        setDlMessage(
          `Download limit reached. You can download ${remainingDownloads ?? 0} more.`
        )
        break
      }
      await downloadPhoto(photo)
      await new Promise((r) => setTimeout(r, 400))
    }
  }

  const checkout = async () => {
    if (!cart.length) return
    setCheckoutLoading(true)
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          galleryId: gallery.id,
          accessToken: galleryAccessToken,
          items: cart.map((c) => ({
            description: `${c.productName} (${c.photoId.slice(0, 8)})`,
            quantity: c.quantity,
            unit_price: c.price,
            photo_id: c.photoId,
            product_id: c.productId,
          })),
        }),
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        alert(data.error || 'Checkout failed')
      }
    } catch {
      alert('Checkout failed')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (lightbox === null) return
      if (e.key === 'Escape') setLightbox(null)
      if (e.key === 'ArrowLeft')
        setLightbox((i) => (i !== null && i > 0 ? i - 1 : i))
      if (e.key === 'ArrowRight')
        setLightbox((i) =>
          i !== null && i < visible.length - 1 ? i + 1 : i
        )
    },
    [lightbox, visible.length]
  )

  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onKey])

  if (!unlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <form
          onSubmit={tryUnlock}
          className="glass-panel w-full max-w-sm rounded-3xl p-8 shadow-xl"
        >
          <h1 className="text-xl font-semibold text-neutral-900 mb-1">
            {gallery.title}
          </h1>
          <p className="text-sm text-neutral-500 mb-6">
            This gallery is password protected
          </p>
          {pwError && (
            <p className="text-sm text-red-600 mb-3">Incorrect password</p>
          )}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            autoFocus
          />
          <button
            type="submit"
            disabled={assetsLoading}
            className="w-full rounded-full bg-neutral-900 text-white py-3 text-sm font-medium hover:bg-neutral-800 transition disabled:opacity-60"
          >
            {assetsLoading ? 'Verifying…' : 'Unlock gallery'}
          </button>
        </form>
      </div>
    )
  }

  const firstPreview = photos[0] ? signedAssets[photos[0].id]?.preview : ''
  const focus = `${gallery.cover_focus_x ?? DEFAULT_FOCUS.x}% ${gallery.cover_focus_y ?? DEFAULT_FOCUS.y}%`

  const step = (direction: -1 | 1) =>
    setLightbox((i) => (i === null ? i : Math.min(visible.length - 1, Math.max(0, i + direction))))

  const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0)

  return (
    <div className="min-h-screen bg-[var(--ivory)]">
      <header className="gallery-site-header sticky top-0 z-30">
        <div className="gallery-header-inner">
          <a href="#" className="gallery-brand" aria-label="Lumeriq Visuals home">
            <span className="gallery-brand-mark">LV</span>
            <span><strong>Lumeriq Visuals</strong><small>Photography studio</small></span>
          </a>
          <div className="gallery-header-caption">A private collection</div>
          <div className="flex items-center gap-2">
            {allowDownloads ? (
              <>
                {favorites.size > 0 && (
                  <button
                    type="button"
                    onClick={downloadFavorites}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-[0.65rem] tracking-wide uppercase font-medium text-[var(--ivory)] hover:border-[var(--champagne)] hover:text-[var(--champagne)] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Selected ({favorites.size})
                  </button>
                )}
                <button
                  type="button"
                  onClick={downloadAll}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-[0.65rem] tracking-wide uppercase font-medium text-[var(--ivory)] hover:border-[var(--champagne)] hover:text-[var(--champagne)] transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                  {maxDownloads != null && (
                    <span className="text-neutral-400">
                      {remainingDownloads}/{maxDownloads}
                    </span>
                  )}
                </button>
              </>
            ) : (
              <span className="hidden sm:inline text-[0.65rem] tracking-wide uppercase text-[var(--stone)] px-2">
                Preview only · {favorites.size} selected
              </span>
            )}
            <button
              type="button"
              onClick={() => document.getElementById('selection-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              disabled={favorites.size === 0 || selectionLocked}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--champagne)]/60 px-3 py-1.5 text-[0.65rem] tracking-wide uppercase font-semibold text-[var(--champagne)] hover:bg-[var(--champagne)]/10 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <Heart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Submit selections</span>
              <span>{favorites.size}</span>
            </button>
            {forSale.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCart(true)}
              className="relative inline-flex items-center gap-1.5 rounded-full bg-[var(--champagne)] text-[var(--ink)] px-3 py-1.5 text-[0.65rem] tracking-wide uppercase font-semibold hover:bg-[var(--champagne-light)] transition"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cart</span>
              {cart.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-[10px] flex items-center justify-center">
                  {cart.length}
                </span>
              )}
            </button>
            )}
          </div>
        </div>
      </header>

      {!allowDownloads && (
        <div className="bg-amber-50 border-b border-amber-100">
          <div className="max-w-6xl mx-auto px-4 py-2.5 text-center text-xs sm:text-sm text-amber-900">
            Preview mode — images are watermarked. Select favourites with the
            heart. Downloads are not enabled yet.
          </div>
        </div>
      )}

      {allowDownloads && maxDownloads != null && (
        <div className="bg-neutral-100 border-b border-neutral-200">
          <div className="max-w-6xl mx-auto px-4 py-2 text-center text-xs text-neutral-600">
            You can download up to <strong>{maxDownloads}</strong> photos ·{' '}
            <strong>{remainingDownloads}</strong> remaining
          </div>
        </div>
      )}

      {dlMessage && (
        <div role="alert" className="fixed inset-x-3 bottom-4 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-lg bg-red-700 px-4 py-3 text-sm text-white shadow-lg">
          <span className="flex-1">{dlMessage}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setDlMessage(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {selectionLocked && (
        <div className="bg-neutral-100 border-b border-neutral-200">
          <div className="max-w-6xl mx-auto px-4 py-2 text-center text-xs text-neutral-700">
            Photo selections are currently locked. Please contact the studio if you need to make a change.
          </div>
        </div>
      )}

      <section className="gallery-cover">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="" style={{ objectPosition: focus }} />
        ) : firstPreview ? (
          <WatermarkedImage src={firstPreview} alt="" className="gallery-cover-fallback" watermark={showWatermark && !signedAssets[photos[0].id]?.marked} />
        ) : null}
        <div className="gallery-cover-text">
          <h1 className="font-display">{gallery.title}</h1>
          {gallery.event_date && (
            <p>{new Date(gallery.event_date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
          )}
          <button type="button" onClick={() => document.getElementById('photos')?.scrollIntoView({ behavior: 'smooth' })}>
            View gallery
          </button>
        </div>
      </section>

      <main id="photos" className="gallery-main">
        {photos.length === 0 ? (
          <p className="text-center text-sm text-neutral-500 py-20">No photos in this gallery yet.</p>
        ) : assetsLoading ? (
          <p className="py-20 text-center text-sm text-neutral-500">Preparing your private gallery…</p>
        ) : (
          <>
            <p className="mb-4 text-center text-xs text-neutral-500">
              {photos.length} photographs, {favorites.size} selected
            </p>
            {sections.length > 0 && (
              <nav aria-label="Gallery sections" className="mb-4 flex gap-2 overflow-x-auto pb-1 sm:justify-center">
                {['', ...sections].map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={section === name}
                    onClick={() => { setSection(name); setLightbox(null) }}
                    className={`shrink-0 rounded-full border px-4 py-1.5 text-sm ${section === name ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 text-neutral-700'}`}
                  >
                    {name || 'All'}
                  </button>
                ))}
              </nav>
            )}
            <MasonryGrid key={section} ids={visible.map((p) => p.id)} ratios={ratios}>
              {(id, i) => (
                <button
                  type="button"
                  onClick={() => setLightbox(i)}
                  aria-label={`View photograph ${i + 1}`}
                  className="gallery-tile"
                  onContextMenu={showWatermark ? (event) => event.preventDefault() : undefined}
                >
                  <WatermarkedImage
                    src={signedAssets[id]?.preview || ''}
                    alt=""
                    className="block h-full w-full object-cover"
                    watermark={showWatermark && !signedAssets[id]?.marked}
                    onRatio={(ratio) => setRatios((current) => (current[id] === ratio ? current : { ...current, [id]: ratio }))}
                  />
                  {favorites.has(id) && (
                    <Heart className="absolute top-2 right-2 w-4 h-4 text-red-500 fill-red-500 drop-shadow" />
                  )}
                </button>
              )}
            </MasonryGrid>
          </>
        )}
      </main>

      {allowDownloads && (
        <section className="max-w-7xl mx-auto px-3 sm:px-5 pb-6">
          <div className="glass-panel rounded-3xl p-5 sm:p-7">
            <p className="text-[0.65rem] tracking-[0.16em] uppercase text-neutral-500">Your photos are ready</p>
            <h2 className="font-display text-xl text-neutral-900 mb-3">How to download</h2>
            {gallery.download_message ? (
              <p className="whitespace-pre-line break-words text-sm text-neutral-600">{gallery.download_message}</p>
            ) : (
            <ul className="list-disc pl-5 space-y-1 text-sm text-neutral-600">
              <li>To save one photo, open it and tap <strong>Download</strong>.</li>
              <li>To save several at once, tap <strong>Download</strong> at the top of the page. Allow multiple downloads if your browser asks.</li>
              <li>Saved photos are usually in your Downloads folder or Files app.</li>
            </ul>
            )}
            {gallery.max_downloads != null && <p className="mt-2 text-sm text-neutral-600">You can download up to {gallery.max_downloads} photos.</p>}
          </div>
        </section>
      )}

      <section id="selection-panel" className="max-w-7xl mx-auto px-3 sm:px-5 pb-12">
        <details key={String(allowDownloads)} open={!allowDownloads} className="glass-panel rounded-3xl p-5 sm:p-7">
          <summary className={allowDownloads ? 'cursor-pointer text-sm font-medium text-neutral-800 mb-3' : 'hidden'}>
            Send your favourites to the studio (optional)
          </summary>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <p className="text-[0.65rem] tracking-[0.16em] uppercase text-neutral-500">Your favourites</p>
              <h2 className="font-display text-xl text-neutral-900">Submit photo selections</h2>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">{favorites.size} selected</span>
          </div>
          <p className="whitespace-pre-line break-words text-sm text-neutral-600 mb-4">{gallery.selection_message || 'Open any photo and tap the heart to add it to your selection. When you are ready, submit your choices to the studio.'}</p>
          <label className="block text-xs font-medium text-neutral-700 mb-1.5" htmlFor="selection-notes">Notes for the studio (optional)</label>
          <textarea id="selection-notes" value={selectionNotes} onChange={(e) => setSelectionNotes(e.target.value)} disabled={selectionLocked} maxLength={2000} rows={3} placeholder="Tell us about any retouching requests or special instructions…" className="w-full rounded-xl border border-neutral-200 px-3.5 py-3 text-sm text-neutral-800 outline-none focus:ring-2 focus:ring-neutral-300 disabled:bg-neutral-100" />
          {selectionMessage && <p role="status" className="mt-3 text-sm text-neutral-700">{selectionMessage}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-neutral-500">{selectionLocked ? 'This gallery is locked for changes.' : gallery.selection_policy === 'lock_after_submit' ? 'Submitting will lock your selections.' : 'You can submit updated selections until the studio locks this gallery.'}</p>
            <button type="button" onClick={submitSelections} disabled={favorites.size === 0 || selectionLocked || selectionSubmitting || !galleryAccessToken} className="rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40">
              {selectionSubmitting ? 'Submitting…' : selectionLocked ? 'Selections locked' : 'Submit selections'}
            </button>
          </div>
        </details>
      </section>

      {lightbox !== null && visible[lightbox] && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between px-4 h-14">
            <span className="text-white/70 text-sm">
              {lightbox + 1} / {visible.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleFav(visible[lightbox].id)}
                disabled={selectionLocked}
                className="p-2 text-white/80 hover:text-white disabled:opacity-30"
              >
                <Heart
                  className={`w-5 h-5 ${
                    favorites.has(visible[lightbox].id)
                      ? 'fill-red-500 text-red-500'
                      : ''
                  }`}
                />
              </button>
              {allowDownloads && (
                <button
                  type="button"
                  onClick={() => downloadPhoto(visible[lightbox])}
                  className="p-2 text-white/80 hover:text-white"
                  title={
                    canDownloadPhoto(visible[lightbox].id)
                      ? 'Download original'
                      : 'Download limit reached'
                  }
                >
                  <Download className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-2 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 flex items-center justify-center relative px-2 min-h-0"
            onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX === null) return
              const distance = e.changedTouches[0].clientX - touchX
              if (Math.abs(distance) > 50) step(distance > 0 ? -1 : 1)
              setTouchX(null)
            }}
          >
            <button
              type="button"
              onClick={() =>
                setLightbox((i) => (i !== null && i > 0 ? i - 1 : i))
              }
              className="absolute left-2 z-10 p-2 text-white/60 hover:text-white disabled:opacity-20"
              disabled={lightbox === 0}
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
            <div className="max-h-full max-w-full">
              <WatermarkedImage
                key={visible[lightbox].id}
                src={signedAssets[visible[lightbox].id]?.preview || ''}
                alt=""
                className="max-h-[calc(100dvh-13rem)] max-w-full object-contain"
                watermark={showWatermark && !signedAssets[visible[lightbox].id]?.marked}
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setLightbox((i) =>
                  i !== null && i < visible.length - 1 ? i + 1 : i
                )
              }
              className="absolute right-2 z-10 p-2 text-white/60 hover:text-white disabled:opacity-20"
              disabled={lightbox === visible.length - 1}
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          </div>
          {forSale.length > 0 && (
          <div className="px-4 py-3 border-t border-white/10 flex flex-wrap gap-2 justify-center">
            {forSale.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(visible[lightbox].id, p.id)}
                className="rounded-full bg-white/10 hover:bg-white/20 text-white text-xs px-3 py-1.5 transition"
              >
                {p.name} · {formatCurrency(p.price)}
              </button>
            ))}
          </div>
          )}
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowCart(false)}
          />
          <div className="relative w-full max-w-md bg-white h-full shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-5 h-14 border-b border-neutral-100">
              <h2 className="font-semibold text-neutral-900">Cart</h2>
              <button type="button" onClick={() => setShowCart(false)}>
                <X className="w-5 h-5 text-neutral-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-10">
                  Your cart is empty. Open a photo to add prints or downloads.
                </p>
              ) : (
                cart.map((item, i) => (
                  <div
                    key={`${item.photoId}-${item.productId}-${i}`}
                    className="flex items-center justify-between text-sm"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">
                        {item.productName}
                      </p>
                      <p className="text-neutral-400 text-xs">
                        Qty {item.quantity}
                      </p>
                    </div>
                    <p className="text-neutral-700">
                      {formatCurrency(item.price * item.quantity)}
                    </p>
                  </div>
                ))
              )}
            </div>
            {cart.length > 0 && (
              <div className="border-t border-neutral-100 p-5 space-y-3">
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(cartTotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={checkout}
                  disabled={checkoutLoading}
                  className="w-full rounded-lg bg-neutral-900 text-white py-3 text-sm font-medium hover:bg-neutral-800 disabled:opacity-60 transition"
                >
                  {checkoutLoading ? 'Redirecting…' : 'Checkout with Stripe'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
