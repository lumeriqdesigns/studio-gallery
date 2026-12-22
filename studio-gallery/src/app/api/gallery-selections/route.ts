import { NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const slug = typeof body.slug === 'string' ? body.slug : ''
    const accessToken = typeof body.accessToken === 'string' ? body.accessToken : ''
    const photoIds = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.filter((id: unknown) => typeof id === 'string'))]
      : []
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : ''

    if (!slug || !accessToken || photoIds.length === 0 || photoIds.length > 500) {
      return NextResponse.json({ error: 'Select at least one photo before submitting.' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Selection submission is temporarily unavailable.' }, { status: 503 })
    }
    const [tokenPayload, suppliedSignature] = accessToken.split('.')
    if (!tokenPayload || !suppliedSignature) {
      return NextResponse.json({ error: 'Open the gallery again before submitting your selections.' }, { status: 401 })
    }
    const expectedSignature = createHmac('sha256', serviceKey).update(tokenPayload).digest('base64url')
    const validSignature = suppliedSignature.length === expectedSignature.length
      && timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))
    if (!validSignature) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }
    const [tokenGalleryId, expiresAtRaw] = Buffer.from(tokenPayload, 'base64url').toString('utf8').split('.')
    const tokenExpiresAt = Number(expiresAtRaw)
    if (!tokenGalleryId || !Number.isFinite(tokenExpiresAt) || tokenExpiresAt <= Date.now()) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }

    const supabase = createSupabaseClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: gallery, error: galleryError } = await supabase
      .from('galleries')
      .select('id, is_published, selections_locked, selection_policy, expires_at')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()

    if (galleryError || !gallery || gallery.id !== tokenGalleryId || gallery.selections_locked || (gallery.expires_at && new Date(gallery.expires_at) <= new Date())) {
      return NextResponse.json({ error: 'This gallery is not accepting selections.' }, { status: 403 })
    }

    const { error } = await supabase.from('gallery_selection_submissions').insert({
      gallery_id: gallery.id,
      selected_photo_ids: photoIds,
      notes: notes || null,
    })

    if (error) {
      const locked = /row-level security|policy|not accepting selections|gallery is locked/i.test(error.message)
      return NextResponse.json({ error: locked ? 'This gallery is no longer accepting changes.' : error.message }, { status: locked ? 403 : 500 })
    }

    return NextResponse.json({
      success: true,
      selectionsLocked: gallery.selection_policy === 'lock_after_submit',
      message: gallery.selection_policy === 'lock_after_submit'
        ? 'Your selections have been submitted and are now locked.'
        : 'Your selections have been submitted. You can return and submit an updated selection until the studio locks this gallery.',
    })
  } catch {
    return NextResponse.json({ error: 'Unable to submit selections. Please try again.' }, { status: 500 })
  }
}
