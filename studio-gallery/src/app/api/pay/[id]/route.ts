import { NextResponse } from 'next/server'
import { adminClient, paystack } from '@/lib/paystack'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
  const back = (problem: string) => NextResponse.redirect(`${origin}/pay/${id}?problem=${problem}`, 303)
  try {
    const form = await request.formData()
    const { data: invoice } = await adminClient()
      .from('invoices')
      .select('id, invoice_number, status, amount_total, clients(email)')
      .eq('id', id)
      .maybeSingle()
    if (!invoice || !['sent', 'overdue'].includes(invoice.status)) return back('unavailable')

    const client = invoice.clients as unknown as { email: string | null } | null
    const email = String(form.get('email') || client?.email || '').trim()
    if (!email) return back('email')

    const data = await paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email,
        amount: Math.round(Number(invoice.amount_total) * 100),
        currency: 'NGN',
        reference: `inv_${crypto.randomUUID()}`,
        callback_url: `${origin}/pay/${id}`,
        metadata: { invoice_id: invoice.id, invoice_number: invoice.invoice_number },
      }),
    })
    return NextResponse.redirect(data.authorization_url, 303)
  } catch (error) {
    console.error('Paystack start error:', error)
    return back('failed')
  }
}
