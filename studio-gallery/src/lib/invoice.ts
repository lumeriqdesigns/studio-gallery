import type { LineItem } from '@/types/database'

const round = (n: number) => Math.round(n * 100) / 100

export function invoiceTotals(items: LineItem[], discount = 0, taxRate = 0) {
  const subtotal = round(items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0))
  const reduction = round(Math.min(Math.max(discount, 0), subtotal))
  const tax = round((subtotal - reduction) * (taxRate / 100))
  return { subtotal, discount: reduction, tax, total: round(subtotal - reduction + tax) }
}
