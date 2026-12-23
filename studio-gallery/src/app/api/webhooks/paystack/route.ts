import { NextResponse } from 'next/server'
import { confirmInvoicePayment } from '@/lib/paystack'

// The request body is only used as a hint: the payment is re-checked with Paystack
// using the secret key, so a forged call cannot mark anything as paid.
export async function POST(request: Request) {
  const event = await request.json().catch(() => null)
  const reference = event?.data?.reference
  if (event?.event !== 'charge.success' || typeof reference !== 'string' || !reference.startsWith('inv_')) {
    return NextResponse.json({ received: true })
  }
  try {
    await confirmInvoicePayment(reference)
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Paystack webhook error:', error)
    return NextResponse.json({ error: 'Could not confirm payment.' }, { status: 500 })
  }
}
