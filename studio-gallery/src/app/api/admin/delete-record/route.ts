import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const TABLES = { client: 'clients', booking: 'bookings', invoice: 'invoices' } as const

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'You must be signed in.' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const type = body?.type as keyof typeof TABLES
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!Object.hasOwn(TABLES, type) || !id) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  if (type === 'client') {
    // Deleting a client also deletes their invoices, so protect payment records.
    const { count, error } = await supabase
      .from('invoices')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', id)
      .eq('status', 'paid')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (count) return NextResponse.json({ error: 'This client has paid invoices. Delete those invoices first if you really want to remove the client.' }, { status: 409 })
  }

  const { data, error } = await supabase.from(TABLES[type]).delete().eq('id', id).select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Not found, or you do not have permission.' }, { status: 404 })
  return NextResponse.json({ success: true })
}
