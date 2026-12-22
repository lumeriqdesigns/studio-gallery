import { getAppUrl } from '@/lib/app-url'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { InvoiceForm } from '@/components/invoices/InvoiceForm'
import { DeleteConfirmButton } from '@/components/ui/DeleteConfirmButton'
import { CopyLinkButton } from '@/components/gallery/CopyLinkButton'
import { WhatsAppButton } from '@/components/ui/WhatsAppButton'
import { SendInvoiceButton } from '@/components/invoices/SendInvoiceButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Client, Invoice } from '@/types/database'

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const [{ data: invoice }, { data: clients }] = await Promise.all([
    supabase.from('invoices').select('*, clients(name, email, phone)').eq('id', id).single(),
    supabase.from('clients').select('*').order('name'),
  ])
  if (!invoice) notFound()
  const appUrl = await getAppUrl()

  return (
    <div>
      <Link href="/admin/invoices" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800 mb-6">
        <ChevronLeft className="w-4 h-4" /> Invoices
      </Link>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
            {invoice.invoice_number}
          </h1>
          <div className="flex items-center gap-3 mt-2">
            <StatusBadge status={invoice.status} />
            <span className="text-sm text-neutral-500">
              {formatCurrency(Number(invoice.amount_total))}
              {invoice.due_date ? ` · due ${formatDate(invoice.due_date)}` : ''}
            </span>
          </div>
          {invoice.status !== 'draft' && (
            <div className="flex items-center gap-2 text-xs text-neutral-500 mt-2 break-all">
              <a href={`/pay/${invoice.id}`} target="_blank" rel="noopener noreferrer" className="underline">View client invoice</a>
              <CopyLinkButton url={`${appUrl}/pay/${invoice.id}`} />
              <WhatsAppButton phone={invoice.clients?.phone} message={`Hello ${invoice.clients?.name || ''}, here is invoice ${invoice.invoice_number} for ${formatCurrency(Number(invoice.amount_total))}: ${appUrl}/pay/${invoice.id}`} />
            </div>
          )}
        </div>
        <div className="flex items-start gap-3">
          {invoice.status === 'draft' && <SendInvoiceButton invoiceId={invoice.id} />}
          <DeleteConfirmButton endpoint="/api/admin/delete-record" payload={{ type: 'invoice', id: invoice.id }} title="Delete this invoice?" description="The payment link stops working." itemName={invoice.invoice_number} redirectTo="/admin/invoices" />
        </div>
      </div>
      {invoice.status === 'paid' ? (
        <p className="text-sm text-neutral-600">Paid invoices are locked. Reference: {invoice.payment_reference || 'not recorded'}</p>
      ) : (
        <InvoiceForm invoice={invoice as Invoice} clients={(clients as Client[]) ?? []} />
      )}
    </div>
  )
}
