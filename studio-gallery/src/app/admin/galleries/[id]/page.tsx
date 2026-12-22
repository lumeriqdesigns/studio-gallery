import { getAppUrl } from '@/lib/app-url'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, ExternalLink } from 'lucide-react'
import { GalleryForm } from '@/components/gallery/GalleryForm'
import { GalleryActivity, type ActivityStats } from '@/components/gallery/GalleryActivity'
import { WhatsAppButton } from '@/components/ui/WhatsAppButton'
import { CoverUploader } from '@/components/gallery/CoverUploader'
import { DEFAULT_FOCUS } from '@/lib/images'
import { PhotoUploader } from '@/components/gallery/PhotoUploader'
import { CopyLinkButton } from '@/components/gallery/CopyLinkButton'
import { SelectionManager } from '@/components/gallery/SelectionManager'
import { DeleteConfirmButton } from '@/components/ui/DeleteConfirmButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { Gallery, Photo, Client, GallerySelectionSubmission } from '@/types/database'

export default async function EditGalleryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: gallery }, { data: photos }, { data: clients }, { data: selections }] =
    await Promise.all([
      supabase.from('galleries').select('*').eq('id', id).single(),
      supabase
        .from('photos')
        .select('*')
        .eq('gallery_id', id)
        .order('position'),
      supabase.from('clients').select('*').order('name'),
      supabase.from('gallery_selection_submissions').select('*').eq('gallery_id', id).order('created_at', { ascending: false }),
    ])

  if (!gallery) notFound()

  const photoRows = (photos || []) as Photo[]
  const signedPaths = photoRows.flatMap((photo) => [photo.thumbnail_path || photo.storage_path, photo.storage_path])
  const { data: signedFiles } = signedPaths.length
    ? await supabase.storage.from('gallery-photos').createSignedUrls(signedPaths, 60 * 60 * 12)
    : { data: [] }
  const photosWithSignedUrls = photoRows.map((photo, index) => ({
    ...photo,
    preview_url: signedFiles?.[index * 2]?.signedUrl || '',
    original_url: signedFiles?.[index * 2 + 1]?.signedUrl || '',
  }))

  const coverPath: string | null = gallery.cover_photo_url?.includes('/covers/') ? gallery.cover_photo_url : null
  const { data: signedCover } = coverPath
    ? await supabase.storage.from('gallery-photos').createSignedUrl(coverPath, 60 * 60 * 12)
    : { data: null }

  const { data: stats } = await supabase.rpc('gallery_activity_stats', { p_gallery_id: id })
  const client = (clients as Client[] | null)?.find((c) => c.id === gallery.client_id)

  const appUrl = await getAppUrl()
  const shareUrl = `${appUrl}/g/${gallery.slug}`

  return (
    <div>
      <Link
        href="/admin/galleries"
        className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Galleries
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
          <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
            {gallery.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <StatusBadge
              status={gallery.is_published ? 'published' : 'draft_gallery'}
            />
            <span className="text-xs text-neutral-500 border border-neutral-200 rounded-md px-2 py-0.5">
              {gallery.allow_downloads
                ? `Downloads on${gallery.max_downloads != null ? ` · max ${gallery.max_downloads}` : ' · unlimited'}`
                : 'Preview / selects only'}
            </span>
            {gallery.is_published && (
              <div className="flex items-center gap-1.5 text-sm text-neutral-500">
                <code className="text-xs bg-neutral-100 px-1.5 py-0.5 rounded">
                  /g/{gallery.slug}
                </code>
                <CopyLinkButton url={shareUrl} />
                <WhatsAppButton phone={client?.phone} message={`Hello ${client?.name || ''}, your gallery "${gallery.title}" is ready: ${shareUrl}`} />
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 text-neutral-400 hover:text-neutral-700"
                  title="View as client"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
          </div>
          <DeleteConfirmButton
            endpoint="/api/admin/delete-gallery"
            payload={{ galleryId: id }}
            title="Delete this gallery?"
            description="This permanently removes the gallery, all uploaded photos, client selections and related gallery records."
            itemName={gallery.title}
            redirectTo="/admin/galleries"
          />
        </div>
      </div>

      {stats && <GalleryActivity stats={stats as ActivityStats} photos={photosWithSignedUrls as Photo[]} />}

      <SelectionManager
        galleryId={id}
        locked={gallery.selections_locked === true}
        submissions={(selections as GallerySelectionSubmission[]) ?? []}
        photos={(photosWithSignedUrls as Photo[]) ?? []}
      />

      <CoverUploader
        galleryId={id}
        coverPath={coverPath}
        coverUrl={signedCover?.signedUrl || ''}
        focus={{ x: gallery.cover_focus_x ?? DEFAULT_FOCUS.x, y: gallery.cover_focus_y ?? DEFAULT_FOCUS.y }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div>
          <h2 className="text-sm font-medium text-neutral-900 mb-4">
            Gallery settings
          </h2>
          <GalleryForm
            gallery={gallery as Gallery}
            clients={(clients as Client[]) ?? []}
          />
        </div>
        <div>
          <h2 className="text-sm font-medium text-neutral-900 mb-4">Photos</h2>
          <PhotoUploader
            galleryId={id}
            photos={(photosWithSignedUrls as Photo[]) ?? []}
          />
        </div>
      </div>
    </div>
  )
}
