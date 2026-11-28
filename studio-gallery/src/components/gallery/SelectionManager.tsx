'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Check, Lock, LockOpen, RefreshCw } from 'lucide-react'
import type { GallerySelectionSubmission, Photo } from '@/types/database'

const statusLabels: Record<GallerySelectionSubmission['status'], string> = {
  submitted: 'Awaiting editing',
  in_progress: 'Editing in progress',
  completed: 'Completed',
  delivered: 'Delivered',
}

function imageUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/gallery-photos/${path}`
}

export function SelectionManager({
  galleryId,
  locked,
  submissions,
  photos,
}: {
  galleryId: string
  locked: boolean
  submissions: GallerySelectionSubmission[]
  photos: Photo[]
}) {
  const [isLocked, setIsLocked] = useState(locked)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const photoById = new Map(photos.map((photo) => [photo.id, photo]))

  const toggleLock = async () => {
    setBusy(true)
    setMessage(null)
    const supabase = createClient()
    const { error } = await supabase
      .from('galleries')
      .update({ selections_locked: !isLocked })
      .eq('id', galleryId)
    if (error) setMessage(error.message)
    else {
      setIsLocked(!isLocked)
      setMessage(!isLocked ? 'Client selections are now locked.' : 'Client selections have been reopened.')
    }
    setBusy(false)
  }

  const updateStatus = async (id: string, status: GallerySelectionSubmission['status']) => {
    const supabase = createClient()
    const { error } = await supabase
      .from('gallery_selection_submissions')
      .update({ status })
      .eq('id', id)
    if (error) setMessage(error.message)
    else window.location.reload()
  }

  return (
    <section className="mb-10 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-neutral-400">Client proofing</p>
          <h2 className="text-lg font-semibold text-neutral-900">Photo selections</h2>
          <p className="text-sm text-neutral-500 mt-1">{submissions.length} submission{submissions.length === 1 ? '' : 's'} received</p>
        </div>
        <button type="button" onClick={toggleLock} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50">
          {isLocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {busy ? 'Saving…' : isLocked ? 'Reopen selections' : 'Lock selections'}
        </button>
      </div>
      {message && <p role="status" className="mb-4 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-700">{message}</p>}
      <div className="mb-5 flex items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-1 font-medium ${isLocked ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{isLocked ? 'Locked' : 'Accepting changes'}</span>
        <span className="text-neutral-400">You can lock or reopen this gallery at any time.</span>
      </div>
      {submissions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 py-10 text-center">
          <p className="text-sm font-medium text-neutral-700">No client selections yet</p>
          <p className="text-xs text-neutral-400 mt-1">When a client submits their choices, they will appear here.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {submissions.map((submission, index) => {
            const selectedPhotos = submission.selected_photo_ids.map((id) => photoById.get(id)).filter((photo): photo is Photo => !!photo)
            return (
              <article key={submission.id} className="border-t border-neutral-100 pt-5 first:border-0 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-neutral-900">Submission {submissions.length - index}</p>
                    <p className="text-xs text-neutral-500">{new Date(submission.created_at).toLocaleString()} · {selectedPhotos.length} photo{selectedPhotos.length === 1 ? '' : 's'}</p>
                  </div>
                  <select aria-label="Editing status" value={submission.status} onChange={(event) => updateStatus(submission.id, event.target.value as GallerySelectionSubmission['status'])} className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-700">
                    {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                {submission.notes && <p className="mb-3 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">“{submission.notes}”</p>}
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2">
                  {selectedPhotos.map((photo) => (
                    <a key={photo.id} href={imageUrl(photo.storage_path)} target="_blank" rel="noreferrer" className="group relative aspect-square overflow-hidden rounded-lg bg-neutral-100">
                      <img src={imageUrl(photo.thumbnail_path || photo.storage_path)} alt="Client selected photograph" className="h-full w-full object-cover transition group-hover:scale-105" />
                      <span className="absolute bottom-1 right-1 rounded-full bg-black/70 p-1 text-white"><Check className="h-3 w-3" /></span>
                    </a>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
