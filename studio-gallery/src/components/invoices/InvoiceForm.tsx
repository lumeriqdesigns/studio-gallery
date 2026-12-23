'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import type { Client, Invoice, LineItem } from '@/types/database'
import { formatCurrency } from '@/lib/utils'
import { invoiceTotals } from '@/lib/invoice'

export function InvoiceForm({
  invoice,
  clients,
}: {
  invoice?: Invoice
  clients: Client[]
}) {
  const router = useRouter()
  const isEdit = !!invoice
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clientId, setClientId] = useState(invoice?.client_id ?? '')
  const [dueDate, setDueDate] = useState(invoice?.due_date ?? '')
  const [issueDate, setIssueDate] = useState(invoice?.issue_date ?? new Date().toISOString().slice(0, 10))
  const [subject, setSubject] = useState(invoice?.subject ?? '')
  const [discount, setDiscount] = useState(Number(invoice?.discount ?? 0))
  const [taxRate, setTaxRate] = useState(Number(invoice?.tax_rate ?? 0))
  const [notes, setNotes] = useState(invoice?.notes ?? '')
  const [terms, setTerms] = useState(invoice?.terms ?? '')
  const [lineItems, setLineItems] = useState<LineItem[]>(
    invoice?.line_items?.length
      ? invoice.line_items
      : [{ description: '', quantity: 1, unit_price: 0 }]
  )

  const totals = invoiceTotals(lineItems, discount, taxRate)
  const total = totals.total
  const details = {
    issue_date: issueDate,
    subject: subject.trim() || null,
    discount: totals.discount,
    tax_rate: taxRate,
    notes: notes.trim() || null,
    terms: terms.trim() || null,
  }
  const field = 'w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm'

  const updateItem = (idx: number, patch: Partial<LineItem>) => {
    setLineItems((items) => items.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clientId) {
      setError('Client is required')
      return
    }
    setLoading(true)
    setError(null)
    const supabase = createClient()
    try {
      if (isEdit && invoice) {
        const { error: err } = await supabase
          .from('invoices')
          .update({
            ...details,
            client_id: clientId,
            due_date: dueDate || null,
            line_items: lineItems,
            amount_total: total,
          })
          .eq('id', invoice.id)
        if (err) throw err
        router.push(`/admin/invoices/${invoice.id}`)
      } else {
        const invoice_number = `INV-${Date.now().toString(36).toUpperCase()}`
        const { data, error: err } = await supabase
          .from('invoices')
          .insert({
            ...details,
            client_id: clientId,
            invoice_number,
            due_date: dueDate || null,
            line_items: lineItems,
            amount_total: total,
            status: 'draft',
          })
          .select('id')
          .single()
        if (err) throw err
        router.push(`/admin/invoices/${data.id}`)
      }
      router.refresh()
    } catch (err: unknown) {
      setError((err as { message?: string })?.message || 'Failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 max-w-2xl">
      {error && <div className="rounded-lg bg-red-50 border border-red-100 p-3 text-sm text-red-700">{error}</div>}
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1.5">Client</label>
        <select required value={clientId} onChange={(e) => setClientId(e.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900">
          <option value="">Select client</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm font-medium text-neutral-700">Issue date
          <input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={`mt-1.5 ${field}`} />
        </label>
        <label className="text-sm font-medium text-neutral-700">Due date
          <input type="date" min={issueDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={`mt-1.5 ${field}`} />
        </label>
      </div>
      <label className="block text-sm font-medium text-neutral-700">Invoice title
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Wedding photography, 14 March" className={`mt-1.5 ${field}`} />
      </label>
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-neutral-700">Line items</label>
          <button type="button"
            onClick={() => setLineItems((i) => [...i, { description: '', quantity: 1, unit_price: 0 }])}
            className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-900">
            <Plus className="w-3.5 h-3.5" /> Add line
          </button>
        </div>
        <div className="space-y-2">
          {lineItems.map((item, idx) => (
            <div key={idx} className="flex flex-wrap gap-2 items-start rounded-lg border border-neutral-200 p-3">
              <label className="w-full text-xs text-neutral-500">Item or service
                <input required value={item.description} onChange={(e) => updateItem(idx, { description: e.target.value })} className={field} />
              </label>
              <label className="w-full text-xs text-neutral-500">What is included (optional)
                <textarea rows={2} value={item.details ?? ''} onChange={(e) => updateItem(idx, { details: e.target.value })} className={field} />
              </label>
              <label className="w-20 text-xs text-neutral-500">Quantity
                <input type="number" min={1} step={1} required value={item.quantity} onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })} className={field} />
              </label>
              <label className="w-36 text-xs text-neutral-500">Unit price (₦)
                <input type="number" min={0} step={0.01} required value={item.unit_price} onChange={(e) => updateItem(idx, { unit_price: Number(e.target.value) })} className={field} />
              </label>
              <p className="flex-1 self-end pb-2.5 text-right text-sm">{formatCurrency(item.quantity * item.unit_price)}</p>
              <button type="button" onClick={() => setLineItems((items) => items.filter((_, i) => i !== idx))}
                aria-label="Remove line" className="self-end p-2 text-neutral-400 hover:text-red-600" disabled={lineItems.length === 1}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm font-medium text-neutral-700">Discount (₦)
          <input type="number" min={0} step={0.01} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className={`mt-1.5 ${field}`} />
        </label>
        <label className="text-sm font-medium text-neutral-700">VAT (%)
          <input type="number" min={0} max={100} step={0.01} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className={`mt-1.5 ${field}`} />
        </label>
      </div>
      <p className="text-right text-sm text-neutral-600">
        Subtotal {formatCurrency(totals.subtotal)}<br />
        Discount {formatCurrency(totals.discount)}<br />
        VAT {formatCurrency(totals.tax)}<br />
        <strong className="text-base text-neutral-900">Total {formatCurrency(total)}</strong>
      </p>
      <label className="block text-sm font-medium text-neutral-700">Note to client
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={`mt-1.5 ${field}`} />
      </label>
      <label className="block text-sm font-medium text-neutral-700">Payment terms
        <textarea rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Balance due before delivery of final photos." className={`mt-1.5 ${field}`} />
      </label>
      <button type="submit" disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 text-white px-5 py-2.5 text-sm font-medium hover:bg-neutral-800 disabled:opacity-60">
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {isEdit ? 'Save invoice' : 'Create invoice'}
      </button>
    </form>
  )
}
