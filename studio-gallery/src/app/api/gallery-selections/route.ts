import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const slug = typeof body.slug === 'string' ? body.slug : ''
    const photoIds = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.filter((id: unknown) => typeof id === 'string'))]
      : []
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : ''

    if (!slug || photoIds.length === 0 || photoIds.length > 500) {
      return NextResponse.json({ error: 'Select at least one photo before submitting.' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: gallery, error: galleryError } = await supabase
      .from('galleries')
      .select('id, is_published, selections_locked, expires_at')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()

    if (galleryError || !gallery || gallery.selections_locked || (gallery.expires_at && new Date(gallery.expires_at) <= new Date())) {
      return NextResponse.json({ error: 'This gallery is not accepting selections.' }, { status: 403 })
    }

    const { error } = await supabase.from('gallery_selection_submissions').insert({
      gallery_id: gallery.id,
      selected_photo_ids: photoIds,
      notes: notes || null,
    })

    if (error) {
      const locked = /row-level security|policy/i.test(error.message)
      return NextResponse.json({ error: locked ? 'This gallery is no longer accepting changes.' : error.message }, { status: locked ? 403 : 500 })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Unable to submit selections. Please try again.' }, { status: 500 })
  }
}
