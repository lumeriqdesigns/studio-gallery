import { NextResponse } from 'next/server'
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
    const photoId = typeof body.photoId === 'string' ? body.photoId : ''
    const accessToken = typeof body.accessToken === 'string' ? body.accessToken : ''
    const visitorId = typeof body.visitorId === 'string' ? body.visitorId.slice(0, 64) : ''
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!slug || !photoId || !accessToken || !visitorId || !supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'This secure download request is invalid.' }, { status: 400 })
    }

    const [tokenPayload, suppliedSignature] = accessToken.split('.')
    if (!tokenPayload || !suppliedSignature) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }
    const expectedSignature = createHmac('sha256', serviceKey).update(tokenPayload).digest('base64url')
    const validSignature = suppliedSignature.length === expectedSignature.length
      && timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))
    if (!validSignature) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }

    const [galleryId, expiresAtRaw] = Buffer.from(tokenPayload, 'base64url').toString('utf8').split('.')
    const expiresAt = Number(expiresAtRaw)
    if (!galleryId || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }

    const supabase = createSupabaseClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: gallery, error: galleryError } = await supabase
      .from('galleries')
      .select('id, allow_downloads, max_downloads, max_downloaders, expires_at')
      .eq('id', galleryId)
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()

    if (galleryError || !gallery || !gallery.allow_downloads || (gallery.expires_at && new Date(gallery.expires_at) <= new Date())) {
      return NextResponse.json({ error: 'Downloads are not available for this gallery.' }, { status: 403 })
    }

    const { data: photo, error: photoError } = await supabase
      .from('photos')
      .select('id, storage_path, file_name')
      .eq('id', photoId)
      .eq('gallery_id', gallery.id)
      .maybeSingle()

    if (photoError || !photo) {
      return NextResponse.json({ error: 'This photograph is not part of the gallery.' }, { status: 404 })
    }

    const { data: signed, error: signedError } = await supabase.storage
      .from('gallery-photos')
      .createSignedUrl(photo.storage_path, 60 * 60, { download: photo.file_name || true })
    if (signedError || !signed?.signedUrl) {
      return NextResponse.json({ error: 'Unable to prepare this download.' }, { status: 500 })
    }

    const sessionId = `v:${createHash('sha256').update(visitorId).digest('hex')}`
    const { data: allowed, error: quotaError } = await supabase.rpc('consume_gallery_download', {
      p_gallery_id: gallery.id,
      p_session_id: sessionId,
      p_photo_id: photo.id,
    })

    if (quotaError) {
      return NextResponse.json({ error: 'Unable to verify this download. Please try again.' }, { status: 500 })
    }
    if (allowed !== true) {
      const { count } = await supabase
        .from('gallery_download_events')
        .select('id', { count: 'exact', head: true })
        .eq('gallery_id', gallery.id)
        .eq('session_hash', sessionId)
      const message = gallery.max_downloaders && !count
        ? 'This gallery has reached the number of people who can download. Please contact the studio.'
        : `Download limit reached (${gallery.max_downloads} photos).`
      return NextResponse.json({ error: message }, { status: 403 })
    }

    return NextResponse.json({ url: signed.signedUrl }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Unable to prepare this download. Please try again.' }, { status: 500 })
  }
}
