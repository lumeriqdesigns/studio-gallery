# Admin delete confirmations

The admin gallery manager now supports confirmed deletion of individual photos and complete galleries.

## Behaviour
- Delete controls are available in the Galleries list and on each gallery's detail page.
- Each photo has a delete control in its thumbnail tile, including on touch screens.
- Clicking Delete opens a warning dialog. Nothing is removed until the administrator clicks **Yes, delete permanently**.
- Cancel or close leaves the item unchanged.
- The dialog shows an in-progress state and any API error.
- Gallery deletion removes the gallery row; database foreign keys cascade photo and gallery-selection records. The endpoint then removes the corresponding original and thumbnail objects from the `gallery-photos` bucket.
- Photo deletion removes the photo row and then removes its original and thumbnail objects.
- If storage cleanup fails after the database record is deleted, an alert explains that orphaned files may need manual cleanup in Supabase Storage.

## Files added
- `src/components/ui/DeleteConfirmButton.tsx`
- `src/app/api/admin/delete-photo/route.ts`
- `src/app/api/admin/delete-gallery/route.ts`

## Files updated
- `src/app/admin/galleries/page.tsx`
- `src/app/admin/galleries/[id]/page.tsx`
- `src/components/gallery/PhotoUploader.tsx`

The API endpoints require a valid Supabase-authenticated user and use the signed-in user's Supabase client, so existing Row Level Security policies still apply. Ensure your authenticated admin policies permit delete operations on `public.photos`, `public.galleries`, and `storage.objects` for the `gallery-photos` bucket.
