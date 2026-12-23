import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'You must be signed in.' }, { status: 401 })

  let galleryId = ''
  try {
    const body = await request.json()
    galleryId = typeof body.galleryId === 'string' ? body.galleryId : ''
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }
  if (!galleryId) return NextResponse.json({ error: 'Gallery ID is required.' }, { status: 400 })

  const { data: gallery, error: galleryError } = await supabase
    .from('galleries')
    .select('id, cover_photo_url')
    .eq('id', galleryId)
    .single()
  if (galleryError || !gallery) return NextResponse.json({ error: 'Gallery not found or you do not have permission to delete it.' }, { status: 404 })

  const { data: photos, error: photosError } = await supabase
    .from('photos')
    .select('storage_path, thumbnail_path, watermarked_path')
    .eq('gallery_id', galleryId)
  if (photosError) return NextResponse.json({ error: photosError.message }, { status: 500 })

  // Delete the gallery first. Database foreign keys cascade its photo and selection records.
  const { error: deleteError } = await supabase.from('galleries').delete().eq('id', galleryId)
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 })

  const paths = (photos || []).flatMap((photo) => [photo.storage_path, photo.thumbnail_path, photo.watermarked_path])
    .concat(gallery.cover_photo_url?.includes('/covers/') ? [gallery.cover_photo_url] : [])
    .concat(`${galleryId}/share.jpg`)
    .filter((path): path is string => Boolean(path))
  const uniquePaths = Array.from(new Set(paths))
  const { error: storageError } = uniquePaths.length
    ? await supabase.storage.from('gallery-photos').remove(uniquePaths)
    : { error: null }

  return NextResponse.json({
    success: true,
    storageCleanupWarning: storageError ? 'The gallery was deleted, but some stored image files could not be removed. Please check Storage.' : null,
  })
}
