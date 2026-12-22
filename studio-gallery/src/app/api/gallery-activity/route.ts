import { NextResponse } from 'next/server'
import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const visitorId = typeof body?.visitorId === 'string' ? body.visitorId.slice(0, 64) : ''
  const [payload, signature] = String(body?.accessToken || '').split('.')
  if (!key || !url || !visitorId || !payload || !signature) return NextResponse.json({ ok: false }, { status: 400 })

  const expected = createHmac('sha256', key).update(payload).digest('base64url')
  const [galleryId, expiresAt] = Buffer.from(payload, 'base64url').toString('utf8').split('.')
  if (signature.length !== expected.length
    || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    || !(Number(expiresAt) > Date.now())) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  const visitor = `v:${createHash('sha256').update(visitorId).digest('hex')}`
  const row = { gallery_id: galleryId, visitor_hash: visitor }
  let error = null

  if (body.kind === 'view') {
    ;({ error } = await supabase.from('gallery_activity').insert({ ...row, kind: 'view' }))
  } else if (body.kind === 'favorite' && typeof body.photoId === 'string') {
    const { data: photo } = await supabase.from('photos').select('id')
      .eq('id', body.photoId).eq('gallery_id', galleryId).maybeSingle()
    if (!photo) return NextResponse.json({ ok: false }, { status: 404 })
    ;({ error } = body.on
      ? await supabase.from('gallery_activity').insert({ ...row, kind: 'favorite', photo_id: photo.id })
      : await supabase.from('gallery_activity').delete().match({ ...row, kind: 'favorite', photo_id: photo.id }))
  } else {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  // 23505: already recorded.
  if (error && error.code !== '23505') return NextResponse.json({ ok: false }, { status: 500 })
  return NextResponse.json({ ok: true })
}
