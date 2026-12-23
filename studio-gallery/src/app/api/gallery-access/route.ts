import { NextResponse } from 'next/server'
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 12

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!slug || slug.length > 160) {
      return NextResponse.json({ error: 'Gallery link is invalid.' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Private gallery access is not configured.' }, { status: 503 })
    }

    const supabase = createSupabaseClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: gallery, error: galleryError } = await supabase
      .from('galleries')
      .select('id, is_published, password_hash, expires_at, cover_photo_url, allow_downloads')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()

    if (galleryError || !gallery || (gallery.expires_at && new Date(gallery.expires_at) <= new Date())) {
      return NextResponse.json({ error: 'This gallery is unavailable or has expired.' }, { status: 404 })
    }

    if (gallery.password_hash) {
      const suppliedHash = createHash('sha256').update(password).digest('hex')
      const expectedHash = String(gallery.password_hash)
      const matches = password.length > 0
        && suppliedHash.length === expectedHash.length
        && timingSafeEqual(Buffer.from(suppliedHash), Buffer.from(expectedHash))
      if (!matches) {
        return NextResponse.json({ error: 'The password you entered is incorrect.' }, { status: 401 })
      }
    }

    const { data: photos, error: photosError } = await supabase
      .from('photos')
      .select('id, storage_path, thumbnail_path, watermarked_path')
      .eq('gallery_id', gallery.id)
      .order('position')

    if (photosError) {
      return NextResponse.json({ error: 'Unable to load this gallery.' }, { status: 500 })
    }

    const photoRows = (photos || []) as { id: string; storage_path: string; thumbnail_path: string | null; watermarked_path: string | null }[]
    // Without free downloads, the clean preview never leaves the server.
    const shouldSendMarked = (photo: { watermarked_path: string | null }) => !gallery.allow_downloads && Boolean(photo.watermarked_path)
    const previewPaths = photoRows.map((photo) => (shouldSendMarked(photo) ? photo.watermarked_path! : photo.thumbnail_path || photo.storage_path))
    const { data: signedPreviews, error: signingError } = previewPaths.length
      ? await supabase.storage.from('gallery-photos').createSignedUrls(previewPaths, SIGNED_URL_TTL_SECONDS)
      : { data: [], error: null }
    if (signingError || (signedPreviews || []).some((asset) => !asset?.signedUrl)) {
      console.error('Gallery preview signing failed:', signingError)
      return NextResponse.json({ error: 'Unable to prepare gallery previews. Please contact the studio.' }, { status: 500 })
    }
    const signedAssets = photoRows.map((photo, index) => [
      photo.id,
      { preview: signedPreviews?.[index]?.signedUrl || '', original: '', marked: shouldSendMarked(photo) },
    ] as const)

    // A missing cover is not an error: the page falls back to the first photo.
    const { data: signedCover } = gallery.cover_photo_url?.includes('/covers/')
      ? await supabase.storage.from('gallery-photos').createSignedUrl(gallery.cover_photo_url, SIGNED_URL_TTL_SECONDS)
      : { data: null }

    const expiresAt = Date.now() + SIGNED_URL_TTL_SECONDS * 1000
    const tokenPayload = Buffer.from(`${gallery.id}.${expiresAt}`).toString('base64url')
    const signature = createHmac('sha256', serviceKey).update(tokenPayload).digest('base64url')

    return NextResponse.json({
      assets: Object.fromEntries(signedAssets),
      cover: signedCover?.signedUrl || '',
      accessToken: `${tokenPayload}.${signature}`,
      expiresAt,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Unable to unlock this gallery. Please try again.' }, { status: 500 })
  }
}
