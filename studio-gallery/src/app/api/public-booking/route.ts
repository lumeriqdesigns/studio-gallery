import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const SESSION_TYPES = new Set([
  'Portrait session',
  'Wedding / engagement',
  'Event coverage',
  'Commercial / brand',
  'Family session',
  'Other',
])

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : ''
    const sessionType = typeof body?.sessionType === 'string' ? body.sessionType : ''
    const preferredDate = typeof body?.preferredDate === 'string' ? body.preferredDate : ''
    const location = typeof body?.location === 'string' ? body.location.trim() : ''
    const message = typeof body?.message === 'string' ? body.message.trim() : ''

    if (!name || name.length > 120 || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter your name and a valid email address.' }, { status: 400 })
    }
    if (!SESSION_TYPES.has(sessionType) || phone.length > 40 || location.length > 200 || message.length > 2000) {
      return NextResponse.json({ error: 'Some booking details are invalid or too long.' }, { status: 400 })
    }
    if (preferredDate && (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || Number.isNaN(Date.parse(`${preferredDate}T00:00:00Z`)))) {
      return NextResponse.json({ error: 'Choose a valid preferred date.' }, { status: 400 })
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceKey) {
      return NextResponse.json({ error: 'Booking submissions are temporarily unavailable.' }, { status: 503 })
    }

    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: existingClient, error: lookupError } = await supabase
      .from('clients')
      .select('id')
      .eq('email', email)
      .limit(1)
      .maybeSingle()
    if (lookupError) throw lookupError

    let clientId = existingClient?.id
    if (clientId) {
      const { error: updateError } = await supabase
        .from('clients')
        .update({ name, phone: phone || null })
        .eq('id', clientId)
      if (updateError) throw updateError
    } else {
      const { data: newClient, error: insertError } = await supabase
        .from('clients')
        .insert({ name, email, phone: phone || null, notes: message || null })
        .select('id')
        .single()
      if (insertError || !newClient) throw insertError || new Error('Could not save client details.')
      clientId = newClient.id
    }

    const notes = [
      message,
      phone ? `Phone: ${phone}` : '',
      `Email: ${email}`,
    ].filter(Boolean).join('\n').slice(0, 3000)

    const { error: bookingError } = await supabase.from('bookings').insert({
      client_id: clientId,
      title: `${sessionType} — ${name}`,
      event_date: preferredDate || null,
      location: location || null,
      status: 'inquiry',
      notes: notes || null,
    })
    if (bookingError) throw bookingError

    return NextResponse.json({ success: true }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Public booking submission failed:', error)
    return NextResponse.json({ error: 'We could not submit your request. Please try again shortly.' }, { status: 500 })
  }
}
