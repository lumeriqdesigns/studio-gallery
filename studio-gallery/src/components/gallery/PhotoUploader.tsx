'use client'

import { useCallback, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Loader2, Upload, GripVertical } from 'lucide-react'
import type { Photo } from '@/types/database'
import { useRouter } from 'next/navigation'
import { resizeImage, watermarkImage } from '@/lib/images'
import { DeleteConfirmButton } from '@/components/ui/DeleteConfirmButton'

type UploadItem = {
  id: string
  file: File
  progress: number
  error?: string
}

export function PhotoUploader({
  galleryId,
  photos: initialPhotos,
}: {
  galleryId: string
  photos: Photo[]
}) {
  const router = useRouter()
  const [photos, setPhotos] = useState(initialPhotos)
  const [queue, setQueue] = useState<UploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [reorderError, setReorderError] = useState<string | null>(null)

  const [section, setSection] = useState('')
  const [preparing, setPreparing] = useState('')
  const sections = [...new Set(photos.map((p) => p.section).filter(Boolean))] as string[]
  const unmarked = photos.filter((p) => !p.watermarked_path)

  const saveSection = async (photoId: string, value: string) => {
    const next = value.trim() || null
    const { error } = await createClient().from('photos').update({ section: next }).eq('id', photoId)
    if (error) return setReorderError('The section could not be saved.')
    setPhotos((current) => current.map((p) => (p.id === photoId ? { ...p, section: next } : p)))
  }

  const createCopies = async () => {
    const supabase = createClient()
    let failed = 0
    for (let i = 0; i < unmarked.length; i++) {
      const photo = unmarked[i]
      setPreparing(`Preparing ${i + 1} of ${unmarked.length}…`)
      try {
        const { data: file, error } = await supabase.storage.from('gallery-photos').download(photo.thumbnail_path || photo.storage_path)
        if (error) throw error
        const path = `${galleryId}/wm/${photo.id}.jpg`
        const { error: upError } = await supabase.storage.from('gallery-photos')
          .upload(path, await watermarkImage(file), { contentType: 'image/jpeg', upsert: true })
        if (upError) throw upError
        const { error: dbError } = await supabase.from('photos').update({ watermarked_path: path }).eq('id', photo.id)
        if (dbError) throw dbError
        setPhotos((current) => current.map((p) => (p.id === photo.id ? { ...p, watermarked_path: path } : p)))
      } catch {
        failed++
      }
    }
    setPreparing(failed ? `${failed} could not be prepared. Try again.` : '')
  }

  const uploadFile = async (file: File, position: number) => {
    const supabase = createClient()
    const id = crypto.randomUUID()
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const storagePath = `${galleryId}/${id}.${ext}`
    const thumbPath = `${galleryId}/thumbs/${id}.jpg`

    setQueue((q) => [...q, { id, file, progress: 10 }])
    const uploadedPaths: string[] = []
    let insertedPhotoId: string | null = null

    try {
      const { error: upErr } = await supabase.storage
        .from('gallery-photos')
        .upload(storagePath, file, { cacheControl: '3600', upsert: false })
      if (upErr) throw upErr
      uploadedPaths.push(storagePath)

      setQueue((q) =>
        q.map((i) => (i.id === id ? { ...i, progress: 50 } : i))
      )

      const copies = [
        [thumbPath, await resizeImage(file, 1400)],
        [`${galleryId}/wm/${id}.jpg`, await watermarkImage(file)],
      ] as const
      for (const [path, blob] of copies) {
        const { error: copyError } = await supabase.storage
          .from('gallery-photos')
          .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
        if (copyError) throw copyError
        uploadedPaths.push(path)
      }
      const thumbnail_path = thumbPath

      setQueue((q) =>
        q.map((i) => (i.id === id ? { ...i, progress: 80 } : i))
      )

      const { data: row, error: dbErr } = await supabase
        .from('photos')
        .insert({
          gallery_id: galleryId,
          storage_path: storagePath,
          file_name: file.name,
          thumbnail_path,
          watermarked_path: `${galleryId}/wm/${id}.jpg`,
          section: section.trim() || null,
          position,
        })
        .select()
        .single()
      if (dbErr) throw dbErr
      insertedPhotoId = (row as Photo).id

      const previewPath = thumbnail_path || storagePath
      const { data: signedPreview, error: signedPreviewError } = await supabase.storage
        .from('gallery-photos')
        .createSignedUrl(previewPath, 60 * 60 * 12)
      if (signedPreviewError || !signedPreview?.signedUrl) {
        throw signedPreviewError || new Error('Unable to prepare the photo preview.')
      }
      setPhotos((p) => [...p, { ...(row as Photo), preview_url: signedPreview.signedUrl }])
      setQueue((q) => q.filter((i) => i.id !== id))

      // Set cover if first photo
      if (position === 0) {
        await supabase
          .from('galleries')
          .update({
            cover_photo_url: thumbnail_path || storagePath,
          })
          .eq('id', galleryId)
          .is('cover_photo_url', null)
      }
    } catch (err: unknown) {
      if (insertedPhotoId) {
        await supabase.from('photos').delete().eq('id', insertedPhotoId)
      }
      if (uploadedPaths.length) {
        await supabase.storage.from('gallery-photos').remove(uploadedPaths)
      }
      const msg = err instanceof Error ? err.message : 'Upload failed'
      setQueue((q) =>
        q.map((i) => (i.id === id ? { ...i, progress: 0, error: msg } : i))
      )
    }
  }

  const onFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'))
      const startPos =
        photos.length > 0
          ? Math.max(...photos.map((p) => p.position)) + 1
          : 0
      for (let i = 0; i < list.length; i++) {
        await uploadFile(list[i], startPos + i)
      }
      router.refresh()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photos, galleryId, section]
  )

  const deletePhoto = (photoId: string) => {
    setPhotos((current) => current.filter((photo) => photo.id !== photoId))
  }

  const movePhoto = async (index: number, direction: -1 | 1) => {
    const next = index + direction
    if (next < 0 || next >= photos.length) return
    setReordering(true)
    setReorderError(null)
    const previous = photos
    const arranged = [...photos]
    const tmp = arranged[index]
    arranged[index] = arranged[next]
    arranged[next] = tmp
    const withPos = arranged.map((p, i) => ({ ...p, position: i }))
    setPhotos(withPos)
    const supabase = createClient()
    const results = await Promise.all(
      withPos.map((p) =>
        supabase.from('photos').update({ position: p.position }).eq('id', p.id)
      )
    )
    const failed = results.find((result) => result.error)
    if (failed?.error) {
      setPhotos(previous)
      await Promise.all(previous.map((photo) =>
        supabase.from('photos').update({ position: photo.position }).eq('id', photo.id)
      ))
      setReorderError('The photo order could not be saved. Please try again.')
    } else {
      router.refresh()
    }
    setReordering(false)
  }

  return (
    <div className="space-y-6">
      <label className="block text-sm text-neutral-700">
        Section for new uploads (optional)
        <input list="sections" value={section} maxLength={40} onChange={(e) => setSection(e.target.value)} placeholder="e.g. Ceremony" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
      </label>
      <datalist id="sections">
        {[...new Set([...sections, 'Ceremony', 'Portraits', 'Reception'])].map((name) => <option key={name} value={name} />)}
      </datalist>
      {(unmarked.length > 0 || preparing) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {unmarked.length} photo(s) have no watermarked preview.{' '}
          <button type="button" onClick={createCopies} disabled={preparing.startsWith('Preparing')} className="font-medium underline">Create watermarked copies</button>
          <p role="status" className="text-xs">{preparing}</p>
        </div>
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files)
        }}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
          dragging
            ? 'border-neutral-900 bg-neutral-50'
            : 'border-neutral-200 hover:border-neutral-300'
        }`}
      >
        <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-3" />
        <p className="text-sm text-neutral-600 mb-2">
          Drag & drop photos here, or
        </p>
        <label className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-800 cursor-pointer transition">
          Choose files
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && onFiles(e.target.files)}
          />
        </label>
      </div>

      {queue.length > 0 && (
        <div className="space-y-2">
          {queue.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3 bg-white border border-neutral-200 rounded-lg px-4 py-2 text-sm"
            >
              {item.error ? (
                <span className="text-red-600 flex-1 truncate">
                  {item.file.name}: {item.error}
                </span>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-neutral-400" />
                  <span className="flex-1 truncate text-neutral-600">
                    {item.file.name}
                  </span>
                  <span className="text-neutral-400">{item.progress}%</span>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {photos.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-900">
              {photos.length} photo{photos.length !== 1 ? 's' : ''}
              {reordering && (
                <span className="text-neutral-400 font-normal ml-2">
                  Saving order…
                </span>
              )}
            </h3>
          </div>
          {reorderError && <p role="alert" className="mb-3 text-xs text-red-600">{reorderError}</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((photo, index) => {
                const src = photo.preview_url || ''
                return (
                  <div key={photo.id}>
                  <div
                    className="relative group aspect-square rounded-lg overflow-hidden bg-neutral-100 border border-neutral-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt=""
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/25 opacity-100 transition sm:bg-black/0 sm:opacity-0 sm:group-hover:bg-black/40 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => movePhoto(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded bg-white/90 text-neutral-700 disabled:opacity-30"
                        title="Move earlier"
                      >
                        <GripVertical className="w-3.5 h-3.5 rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePhoto(index, 1)}
                        disabled={index === photos.length - 1}
                        className="p-1.5 rounded bg-white/90 text-neutral-700 disabled:opacity-30"
                        title="Move later"
                      >
                        <GripVertical className="w-3.5 h-3.5 -rotate-90" />
                      </button>
                      <DeleteConfirmButton
                        endpoint="/api/admin/delete-photo"
                        payload={{ photoId: photo.id }}
                        title="Delete this photo?"
                        description="This removes the photo from this gallery and deletes its uploaded original and thumbnail. Client selections that include it will no longer be available."
                        itemName={`photo ${index + 1}`}
                        compact
                        onDeleted={() => deletePhoto(photo.id)}
                      />
                    </div>
                  </div>
                    <input
                      list="sections"
                      key={photo.section || ''}
                      defaultValue={photo.section || ''}
                      maxLength={40}
                      aria-label={`Section for photo ${index + 1}`}
                      placeholder="Section"
                      onBlur={(e) => e.target.value.trim() !== (photo.section || '') && saveSection(photo.id, e.target.value)}
                      className="mt-1 w-full rounded border border-neutral-200 px-2 py-1 text-xs"
                    />
                  </div>
                )
              })}
          </div>
        </div>
      )}
    </div>
  )
}
