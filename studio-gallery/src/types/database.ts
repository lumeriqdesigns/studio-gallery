export type BookingStatus = 'inquiry' | 'confirmed' | 'completed' | 'cancelled'
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'void'
export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'cancelled'
export type GallerySelectionPolicy = 'editable' | 'lock_after_submit'
export type GallerySelectionStatus = 'submitted' | 'in_progress' | 'completed' | 'delivered'

export type LineItem = {
  description: string
  quantity: number
  unit_price: number
  details?: string
}

export type Client = {
  id: string
  name: string
  email: string | null
  phone: string | null
  notes: string | null
  created_at: string
}

export type Gallery = {
  id: string
  client_id: string | null
  title: string
  event_date: string | null
  cover_photo_url: string | null
  cover_focus_x?: number | null
  cover_focus_y?: number | null
  slug: string
  password_hash: string | null
  expires_at: string | null
  is_published: boolean
  allow_downloads: boolean
  max_downloads: number | null
  max_downloaders?: number | null
  paid_products?: string[]
  download_message?: string | null
  selection_message?: string | null
  selection_policy: GallerySelectionPolicy
  selections_locked: boolean
  created_at: string
  clients?: Client | null
}

export type GallerySelectionSubmission = {
  id: string
  gallery_id: string
  selected_photo_ids: string[]
  notes: string | null
  status: GallerySelectionStatus
  created_at: string
}

export type Photo = {
  id: string
  gallery_id: string
  storage_path: string
  thumbnail_path: string | null
  file_name?: string | null
  watermarked_path?: string | null
  section?: string | null
  position: number
  created_at: string
  preview_url?: string
  original_url?: string
}

export type Booking = {
  id: string
  client_id: string | null
  gallery_id: string | null
  title: string
  event_date: string | null
  location: string | null
  status: BookingStatus
  notes: string | null
  created_at: string
  clients?: Client | null
  galleries?: Gallery | null
}

export type Invoice = {
  id: string
  client_id: string
  booking_id: string | null
  invoice_number: string
  status: InvoiceStatus
  line_items: LineItem[]
  amount_total: number
  stripe_payment_link: string | null
  issue_date?: string
  subject?: string | null
  discount?: number
  tax_rate?: number
  notes?: string | null
  terms?: string | null
  payment_reference?: string | null
  paid_at?: string | null
  due_date: string | null
  created_at: string
  clients?: Client | null
}

export type Order = {
  id: string
  gallery_id: string | null
  client_id: string | null
  stripe_checkout_session_id: string | null
  status: OrderStatus
  line_items: LineItem[]
  amount_total: number
  created_at: string
  galleries?: Gallery | null
  clients?: Client | null
}

export const PRINT_PRODUCTS = [
  { id: 'digital', name: 'Digital download', price: 5000, description: 'High-resolution digital file' },
  { id: 'print-8x10', name: '8×10 print', price: 15000, description: 'Professional photo print' },
  { id: 'print-11x14', name: '11×14 print', price: 25000, description: 'Large format print' },
] as const
