import { notFound } from 'next/navigation'
import { adminClient, confirmInvoicePayment } from '@/lib/paystack'
import { invoiceTotals } from '@/lib/invoice'
import { BRAND, formatCurrency, formatDate } from '@/lib/utils'
import type { Invoice } from '@/types/database'

export const metadata = { robots: { index: false, follow: false } }

const PROBLEMS: Record<string, string> = {
  email: 'Enter your email address to continue.',
  failed: 'The payment could not be started. Please try again or contact the studio.',
  unavailable: 'This invoice is not open for payment.',
}

export default async function PayInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ reference?: string; problem?: string }>
}) {
  const { id } = await params
  const { reference, problem } = await searchParams
  if (reference?.startsWith('inv_')) {
    await confirmInvoicePayment(reference).catch((error) => console.error('Payment check failed:', error))
  }

  const { data } = await adminClient()
    .from('invoices')
    .select('*, clients(name, email, phone)')
    .eq('id', id)
    .maybeSingle()
  const invoice = data as Invoice | null
  if (!invoice || invoice.status === 'draft') notFound()

  const totals = invoiceTotals(invoice.line_items, Number(invoice.discount || 0), Number(invoice.tax_rate || 0))
  const payable = invoice.status === 'sent' || invoice.status === 'overdue'
  const row = 'flex justify-between gap-4 py-1'

  return (
    <main className="min-h-screen bg-neutral-100 px-3 py-8 text-neutral-900">
      <article className="mx-auto max-w-2xl rounded-xl bg-white p-6 sm:p-10">
        <header className="flex flex-wrap justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <p className="font-display text-2xl">{BRAND.name}</p>
            <p className="text-sm text-neutral-500">{BRAND.tagline}</p>
          </div>
          <div className="text-sm sm:text-right">
            <h1 className="font-semibold">Invoice {invoice.invoice_number}</h1>
            <p>Issued {formatDate(invoice.issue_date)}</p>
            {invoice.due_date && <p>Due {formatDate(invoice.due_date)}</p>}
          </div>
        </header>

        <section className="py-5 text-sm">
          <p className="text-neutral-500">Billed to</p>
          <p className="font-medium">{invoice.clients?.name}</p>
          <p>{invoice.clients?.email}</p>
          <p>{invoice.clients?.phone}</p>
          {invoice.subject && <p className="mt-3 font-medium">{invoice.subject}</p>}
        </section>

        <ul className="border-y border-neutral-200 text-sm">
          {invoice.line_items.map((item, i) => (
            <li key={i} className="flex justify-between gap-4 border-b border-neutral-100 py-3 last:border-0">
              <div>
                <p className="font-medium">{item.description}</p>
                {item.details && <p className="whitespace-pre-line text-neutral-500">{item.details}</p>}
                <p className="text-neutral-500">{item.quantity} × {formatCurrency(item.unit_price)}</p>
              </div>
              <p>{formatCurrency(item.quantity * item.unit_price)}</p>
            </li>
          ))}
        </ul>

        <dl className="ml-auto max-w-xs py-4 text-sm">
          <div className={row}><dt>Subtotal</dt><dd>{formatCurrency(totals.subtotal)}</dd></div>
          {totals.discount > 0 && <div className={row}><dt>Discount</dt><dd>-{formatCurrency(totals.discount)}</dd></div>}
          {totals.tax > 0 && <div className={row}><dt>VAT ({Number(invoice.tax_rate)}%)</dt><dd>{formatCurrency(totals.tax)}</dd></div>}
          <div className={`${row} text-lg font-semibold`}><dt>Total</dt><dd>{formatCurrency(Number(invoice.amount_total))}</dd></div>
        </dl>

        {invoice.notes && <p className="mb-3 whitespace-pre-line text-sm">{invoice.notes}</p>}
        {invoice.terms && <p className="mb-6 whitespace-pre-line text-sm text-neutral-500">{invoice.terms}</p>}

        {problem && PROBLEMS[problem] && <p role="alert" className="mb-3 text-sm text-red-700">{PROBLEMS[problem]}</p>}
        {invoice.status === 'paid' && (
          <p role="status" className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
            Paid {formatDate(invoice.paid_at)}. Thank you.
          </p>
        )}
        {invoice.status === 'void' && <p className="text-sm text-neutral-500">This invoice has been cancelled.</p>}
        {payable && (
          <form method="post" action={`/api/pay/${invoice.id}`} className="space-y-3">
            {reference && <p className="text-sm text-neutral-600">If you have just paid, wait a moment and refresh before paying again.</p>}
            {!invoice.clients?.email && (
              <input type="email" name="email" required aria-label="Your email" placeholder="Your email" className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm" />
            )}
            <button type="submit" className="w-full rounded-lg bg-neutral-900 py-3 text-sm font-medium text-white">
              Pay {formatCurrency(Number(invoice.amount_total))} with Paystack
            </button>
          </form>
        )}
      </article>
    </main>
  )
}
