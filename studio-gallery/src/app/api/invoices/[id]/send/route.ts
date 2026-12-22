import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Opens the invoice for payment. The client pays on /pay/[id].
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('invoices')
    .update({ status: 'sent' })
    .eq('id', id)
    .in('status', ['draft', 'sent'])
    .gt('amount_total', 0)
    .select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Save an invoice with a total above zero first.' }, { status: 400 })
  return NextResponse.json({ success: true })
}
