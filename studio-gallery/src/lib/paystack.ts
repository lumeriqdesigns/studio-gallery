import { createClient } from '@supabase/supabase-js'

export function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function paystack(path: string, init?: RequestInit) {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) throw new Error('Paystack is not configured.')
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  })
  const body = await response.json()
  if (!response.ok || !body.status) throw new Error(body.message || 'Paystack request failed.')
  return body.data
}

/** Asks Paystack itself whether a payment succeeded, then marks the invoice paid. */
export async function confirmInvoicePayment(reference: string) {
  const payment = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`)
  const invoiceId = payment?.metadata?.invoice_id
  if (payment?.status !== 'success' || payment.currency !== 'NGN' || !invoiceId) return

  const supabase = adminClient()
  const { data: invoice } = await supabase
    .from('invoices')
    .select('amount_total, status')
    .eq('id', invoiceId)
    .maybeSingle()
  if (!invoice || invoice.status === 'paid' || invoice.status === 'void') return
  if (payment.amount < Math.round(Number(invoice.amount_total) * 100)) return

  const { error } = await supabase
    .from('invoices')
    .update({ status: 'paid', payment_reference: reference, paid_at: payment.paid_at || new Date().toISOString() })
    .eq('id', invoiceId)
  if (error) throw error
}
