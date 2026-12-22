import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'You must be signed in.' }, { status: 401 })

  let photoId = ''
  try {
    const body = await request.json()
    photoId = typeof body.photoId === 'string' ? body.photoId : ''
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }
  if (!photoId) return NextResponse.json({ error: 'Photo ID is required.' }, { status: 400 })

  const { data: photo, error: readError } = await supabase
    .from('photos')
    .select('id, storage_path, thumbnail_path, watermarked_path')
    .eq('id', photoId)
    .single()
  if (readError || !photo) return NextResponse.json({ error: 'Photo not found or you do not have permission to delete it.' }, { status: 404 })

  const { error: deleteError } = await supabase.from('photos').delete().eq('id', photoId)
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 })

  const paths = [photo.storage_path, photo.thumbnail_path, photo.watermarked_path].filter((path): path is string => Boolean(path))
  const { error: storageError } = paths.length
    ? await supabase.storage.from('gallery-photos').remove(paths)
    : { error: null }

  return NextResponse.json({
    success: true,
    storageCleanupWarning: storageError ? 'The photo record was deleted, but its stored file could not be removed. Please check Storage.' : null,
  })
}
