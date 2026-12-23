import { getAppUrl } from '@/lib/app-url'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import { BRAND } from '@/lib/utils'
import { ClientGallery } from '@/components/gallery/ClientGallery'
import type { Gallery, Photo } from '@/types/database'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const base = await getAppUrl()
  const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data } = await supabase.from('galleries').select('title').eq('slug', slug).eq('is_published', true).maybeSingle()
  const title = data?.title || 'Private gallery'
  const description = `View your gallery from ${BRAND.name}`
  const image = new URL(`/api/gallery-share/${encodeURIComponent(slug)}`, base).toString()

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: 'website', images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

export default async function PublicGalleryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-neutral-500">Gallery access is temporarily unavailable.</div>
  }
  const supabase = createSupabaseClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: gallery } = await supabase
    .from('galleries')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle()

  if (!gallery) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="text-center max-w-sm">
          <h1 className="text-xl font-semibold text-neutral-900 mb-2">
            Gallery not found
          </h1>
          <p className="text-sm text-neutral-500">
            This gallery doesn&apos;t exist or is no longer available.
          </p>
        </div>
      </div>
    )
  }

  const expired =
    gallery.expires_at && new Date(gallery.expires_at) < new Date()

  if (expired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="text-center max-w-sm">
          <h1 className="text-xl font-semibold text-neutral-900 mb-2">
            Gallery expired
          </h1>
          <p className="text-sm text-neutral-500">
            This gallery is no longer available. Contact the photographer if
            you need access.
          </p>
        </div>
      </div>
    )
  }

  const { data: photos } = await supabase
    .from('photos')
    .select('*')
    .eq('gallery_id', gallery.id)
    .order('position')

  const requiresPassword = Boolean(gallery.password_hash)
  const safeGallery = { ...gallery, password_hash: null, cover_photo_url: null }
  const safePhotos = ((photos as Photo[]) ?? []).map((photo) => ({
    ...photo,
    storage_path: photo.storage_path.split('/').pop() || 'photo.jpg',
    thumbnail_path: null,
    watermarked_path: null,
  }))

  return (
    <ClientGallery
      gallery={safeGallery as Gallery}
      photos={safePhotos as Photo[]}
      requiresPassword={requiresPassword}
    />
  )
}
