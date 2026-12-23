import { createClient } from '@supabase/supabase-js'

// The picture shown when a gallery link is shared. Only the cover crop or a watermarked
// copy is ever served, and nothing at all for password-protected galleries.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const missing = new Response(null, { status: 404 })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: gallery } = await supabase
    .from('galleries')
    .select('id, password_hash, expires_at')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle()
  if (!gallery || gallery.password_hash || (gallery.expires_at && new Date(gallery.expires_at) <= new Date())) return missing

  const storage = supabase.storage.from('gallery-photos')
  let { data: file } = await storage.download(`${gallery.id}/share.jpg`)
  if (!file) {
    const { data: photo } = await supabase
      .from('photos')
      .select('watermarked_path')
      .eq('gallery_id', gallery.id)
      .not('watermarked_path', 'is', null)
      .order('position')
      .limit(1)
      .maybeSingle()
    if (photo?.watermarked_path) ({ data: file } = await storage.download(photo.watermarked_path))
  }
  if (!file) return missing
  return new Response(file, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300' } })
}
