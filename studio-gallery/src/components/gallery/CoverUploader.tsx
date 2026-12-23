'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { DEFAULT_FOCUS, detectFocus, resizeImage, shareImage, type Focus } from '@/lib/images'

export function CoverUploader({
  galleryId,
  coverPath,
  coverUrl,
  focus,
}: {
  galleryId: string
  coverPath: string | null
  coverUrl: string
  focus: Focus
}) {
  const router = useRouter()
  const [path, setPath] = useState(coverPath)
  const [url, setUrl] = useState(coverUrl)
  const [point, setPoint] = useState(focus)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const isCustom = !!path?.includes('/covers/')

  const save = async (values: Record<string, unknown>) => {
    const { error } = await createClient().from('galleries').update(values).eq('id', galleryId)
    if (error) throw error
  }

  const saveShareImage = async (source: Blob, at: Focus) => {
    const { error } = await createClient().storage.from('gallery-photos')
      .upload(`${galleryId}/share.jpg`, await shareImage(source, at), { contentType: 'image/jpeg', upsert: true })
    if (error) throw error
  }

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await task()
      router.refresh()
    } catch (error) {
      setMessage((error as { message?: string })?.message || 'The cover could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const upload = (file: File) => run(async () => {
    const storage = createClient().storage.from('gallery-photos')
    const image = await resizeImage(file, 2400, 0.85)
    const nextFocus = await detectFocus(file)
    const nextPath = `${galleryId}/covers/${crypto.randomUUID()}.jpg`
    const { error } = await storage.upload(nextPath, image, { contentType: 'image/jpeg' })
    if (error) throw error
    try {
      await save({ cover_photo_url: nextPath, cover_focus_x: nextFocus.x, cover_focus_y: nextFocus.y })
    } catch (saveError) {
      await storage.remove([nextPath])
      throw saveError
    }
    if (isCustom && path) await storage.remove([path])
    await saveShareImage(image, nextFocus)
    const { data } = await storage.createSignedUrl(nextPath, 60 * 60 * 12)
    setPath(nextPath)
    setPoint(nextFocus)
    setUrl(data?.signedUrl || '')
  })

  const remove = () => run(async () => {
    await save({ cover_photo_url: null, cover_focus_x: null, cover_focus_y: null })
    if (path) await createClient().storage.from('gallery-photos').remove([path, `${galleryId}/share.jpg`])
    setPath(null)
    setUrl('')
    setPoint(DEFAULT_FOCUS)
  })

  const moveFocus = (next: Focus) => run(async () => {
    await save({ cover_focus_x: next.x, cover_focus_y: next.y })
    setPoint(next)
    if (isCustom && path) {
      const { data, error } = await createClient().storage.from('gallery-photos').download(path)
      if (error) throw error
      await saveShareImage(data, next)
    }
  })

  const position = `${point.x}% ${point.y}%`

  return (
    <section className="mb-10">
      <h2 className="text-sm font-medium text-neutral-900 mb-1">Cover image</h2>
      <p className="text-xs text-neutral-500 mb-4">
        {url ? 'Tap the large image on the part that must stay visible.' : 'Without a cover, clients see the first photo.'}
      </p>
      {url && (
        <div className="flex flex-col sm:flex-row items-start gap-4 mb-4">
          <button
            type="button"
            disabled={busy}
            aria-label="Set the focal point of the cover"
            className="relative w-full max-w-md cursor-crosshair"
            onClick={(event) => {
              if (event.detail === 0) return // keyboard activation has no pointer position
              const box = event.currentTarget.getBoundingClientRect()
              moveFocus({
                x: Math.round(((event.clientX - box.left) / box.width) * 100),
                y: Math.round(((event.clientY - box.top) / box.height) * 100),
              })
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="Gallery cover" className="block w-full rounded-lg" />
            <span
              className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.6)]"
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
            />
          </button>
          <div className="flex items-end gap-3">
            <figure className="text-xs text-neutral-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="w-48 aspect-video object-cover rounded" style={{ objectPosition: position }} />
              <figcaption className="mt-1">Desktop</figcaption>
            </figure>
            <figure className="text-xs text-neutral-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="w-20 aspect-[9/16] object-cover rounded" style={{ objectPosition: position }} />
              <figcaption className="mt-1">Phone</figcaption>
            </figure>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="rounded-lg bg-neutral-900 text-white px-4 py-2 text-sm font-medium cursor-pointer focus-within:ring-2 focus-within:ring-offset-2">
          {busy ? 'Saving…' : url ? 'Replace cover' : 'Upload cover'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) upload(file)
            }}
          />
        </label>
        {path && (
          <button type="button" disabled={busy} onClick={remove} className="text-sm text-neutral-600 underline">
            Remove cover
          </button>
        )}
      </div>
      {message && <p role="alert" className="mt-2 text-xs text-red-600">{message}</p>}
    </section>
  )
}
