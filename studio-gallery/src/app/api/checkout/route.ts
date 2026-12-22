import { NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getStripe } from '@/lib/stripe'
import { PRINT_PRODUCTS } from '@/types/database'

type RequestedItem = {
  photo_id?: unknown
  product_id?: unknown
  quantity?: unknown
}

type GalleryCheckoutRow = {
  id: string
  is_published: boolean
  allow_downloads: boolean
  expires_at: string | null
}

type OrderInsert = {
  gallery_id: string
  status: 'pending'
  line_items: {
    photo_id: string
    product_id: string
    description: string
    quantity: number
    unit_price: number
  }[]
  amount_total: number
}

export async function POST(request: Request) {
  let admin: ReturnType<typeof createSupabaseClient> | null = null
  let orderId: string | null = null
  let checkoutSessionCreated = false

  try {
    const body = await request.json().catch(() => null)
    const galleryId = typeof body?.galleryId === 'string' ? body.galleryId : ''
    const accessToken = typeof body?.accessToken === 'string' ? body.accessToken : ''
    const requestedItems = Array.isArray(body?.items) ? (body.items as RequestedItem[]) : []

    if (!galleryId || !accessToken || requestedItems.length < 1 || requestedItems.length > 100) {
      return NextResponse.json({ error: 'Your cart is invalid. Please review it and try again.' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Secure checkout is not configured. Please contact the studio.' }, { status: 503 })
    }

    const [tokenPayload, suppliedSignature] = accessToken.split('.')
    if (!tokenPayload || !suppliedSignature) {
      return NextResponse.json({ error: 'Unlock the gallery before checking out.' }, { status: 401 })
    }
    const expectedSignature = createHmac('sha256', serviceKey).update(tokenPayload).digest('base64url')
    const validSignature =
      suppliedSignature.length === expectedSignature.length &&
      timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))
    if (!validSignature) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }
    const [tokenGalleryId, expiresAtRaw] = Buffer.from(tokenPayload, 'base64url').toString('utf8').split('.')
    const tokenExpiresAt = Number(expiresAtRaw)
    if (!tokenGalleryId || !Number.isFinite(tokenExpiresAt) || tokenExpiresAt <= Date.now()) {
      return NextResponse.json({ error: 'Your gallery access has expired. Reopen the gallery.' }, { status: 401 })
    }

    admin = createSupabaseClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // ── Gallery lookup ──────────────────────────────────────────────────────
    const { data: galleryData, error: galleryError } = await admin
      .from('galleries')
      .select('id, is_published, allow_downloads, expires_at')
      .eq('id', galleryId)
      .eq('is_published', true)
      .maybeSingle()

    const gallery = galleryData as GalleryCheckoutRow | null

    if (
      galleryError ||
      !gallery ||
      gallery.id !== tokenGalleryId ||
      (gallery.expires_at && new Date(gallery.expires_at) <= new Date())
    ) {
      return NextResponse.json({ error: 'This gallery is unavailable for checkout.' }, { status: 404 })
    }

    // ── Normalize cart items ────────────────────────────────────────────────
    const products = new Map<string, (typeof PRINT_PRODUCTS)[number]>(
      PRINT_PRODUCTS.map((product) => [product.id, product] as const)
    )
    const normalizedItems: {
      photo_id: string
      product_id: string
      description: string
      quantity: number
      unit_price: number
    }[] = []

    for (const item of requestedItems) {
      if (typeof item.photo_id !== 'string' || typeof item.product_id !== 'string') {
        return NextResponse.json({ error: 'One or more cart items are invalid.' }, { status: 400 })
      }
      if (!Number.isSafeInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 20) {
        return NextResponse.json({ error: 'Each item quantity must be between 1 and 20.' }, { status: 400 })
      }
      const product = products.get(item.product_id as (typeof PRINT_PRODUCTS)[number]['id'])
      if (!product || (product.id === 'digital' && !gallery.allow_downloads)) {
        return NextResponse.json(
          { error: 'One or more selected products are not available for this gallery.' },
          { status: 400 }
        )
      }
      normalizedItems.push({
        photo_id: item.photo_id,
        product_id: product.id,
        description: `${product.name} (${item.photo_id.slice(0, 8)})`,
        quantity: Number(item.quantity),
        unit_price: product.price,
      })
    }

    // ── Validate photos belong to gallery ───────────────────────────────────
    const photoIds = [...new Set(normalizedItems.map((item) => item.photo_id))]
    const { data: validPhotos, error: photosError } = await admin
      .from('photos')
      .select('id')
      .eq('gallery_id', galleryId)
      .in('id', photoIds)

    if (photosError || !validPhotos || (validPhotos as { id: string }[]).length !== photoIds.length) {
      return NextResponse.json({ error: 'One or more photographs do not belong to this gallery.' }, { status: 400 })
    }

    const amountTotal = normalizedItems.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
    if (!Number.isSafeInteger(amountTotal) || amountTotal <= 0) {
      return NextResponse.json({ error: 'The cart total is invalid.' }, { status: 400 })
    }

    // ── Create order ────────────────────────────────────────────────────────
    const orderPayload: OrderInsert = {
      gallery_id: galleryId,
      status: 'pending',
      line_items: normalizedItems,
      amount_total: amountTotal,
    }

    const { data: orderData, error: orderError } = await admin
      .from('orders')
      .insert(orderPayload as never) // cast needed because client is untyped
      .select('id')
      .single()

    if (orderError || !orderData) throw orderError || new Error('Unable to create your order.')
    orderId = (orderData as { id: string }).id

    // ── Stripe Checkout Session ─────────────────────────────────────────────
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      currency: 'ngn',
      line_items: normalizedItems.map((item) => ({
        price_data: {
          currency: 'ngn',
          product_data: {
            name: item.description,
            description: 'Lumeriq Visuals — photography product',
          },
          // Stripe expects the NGN amount in its smallest unit (kobo).
          unit_amount: Math.round(item.unit_price * 100),
        },
        quantity: item.quantity,
      })),
      metadata: {
        type: 'order',
        order_id: orderId,
        gallery_id: galleryId,
        brand: 'Lumeriq Visuals',
      },
      success_url: `${appUrl}/g/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/g/cancelled`,
    })

    checkoutSessionCreated = true

    // ── Attach Stripe session id to order ───────────────────────────────────
    const { error: updateError } = await admin
      .from('orders')
      .update({ stripe_checkout_session_id: session.id } as never)
      .eq('id', orderId)

    if (updateError) throw updateError

    return NextResponse.json({ url: session.url })
  } catch (err: unknown) {
    if (admin && orderId && !checkoutSessionCreated) {
      await admin.from('orders').delete().eq('id', orderId)
    }
    const message = err instanceof Error ? err.message : 'Checkout failed'
    console.error('Checkout error:', message)
    return NextResponse.json({ error: 'Checkout could not be started. Please try again.' }, { status: 500 })
  }
}
