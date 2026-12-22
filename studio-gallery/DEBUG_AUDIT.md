# Studio Gallery — source-level debug audit

Date: 2026-11-29

This pass reviewed the latest `studio-gallery-full-bento-refresh.zip` source, including the admin routes, public gallery flow, booking form, Stripe checkout, Supabase helpers, and SQL migrations.

## Fixes applied

1. **Checkout price and gallery validation** (`src/app/api/checkout/route.ts`)
   - No longer trusts client-submitted product prices or descriptions.
   - Resolves products and prices from the server-side `PRINT_PRODUCTS` catalogue.
   - Requires a valid, unexpired signed gallery-access token.
   - Confirms the gallery is published and unexpired and every photo belongs to it.
   - Validates quantities and cart size; requires server-side Supabase credentials.
   - Cleans up an unpaired pending order if Stripe session creation fails.

2. **Public booking and RLS compatibility** (`src/app/book/page.tsx`, `src/app/api/public-booking/route.ts`)
   - Replaced browser-side anonymous client lookup/update with a validated server endpoint.
   - Uses server-only Supabase service credentials to match/create the client and insert the inquiry.
   - Added field length, email, session type, and date validation.

3. **Gallery preview signing** (`src/app/api/gallery-access/route.ts`)
   - Returns an explicit error if preview URLs cannot be signed instead of returning broken/empty image URLs.

4. **Photo uploads and ordering** (`src/components/gallery/PhotoUploader.tsx`)
   - Cleans up uploaded files and inserted rows when an upload cannot be completed.
   - Reports reorder failures and attempts to restore the prior order.

5. **Browser storage resilience** (`src/components/gallery/ClientGallery.tsx`)
   - Gallery access caching, favourites, and download tracking no longer assume browser storage is available.

6. **Authentication redirect handling** (`src/app/(auth)/login/page.tsx`, `src/app/auth/callback/route.ts`)
   - Restricts post-login redirects to internal paths.

7. **Schema and migration documentation**
   - `0002_core_tables.sql` now includes `allow_downloads` and `max_downloads`, including `ADD COLUMN IF NOT EXISTS` repair statements.
   - `0003_public_booking.sql` safely recreates its policies if they already exist.
   - `0010_restrict_public_gallery_metadata.sql` also removes direct anonymous booking writes because booking now uses the server endpoint.
   - README clarifies that `0001_init.sql` and `0002_core_tables.sql` are alternative baseline schemas, not migrations to run one after another.

## Checks performed

- TypeScript/TSX syntax transpilation: 61 files checked, zero syntax diagnostics.
- Local import path scan: only the expected `./globals.css` style import was not a TS/TSX module.
- ZIP integrity check is performed after packaging.

## Checks still required

A full Next.js build, ESLint run, and live Supabase/Stripe end-to-end test were not possible in this environment because `npm install --legacy-peer-deps` timed out and dependencies are not installed. The SQL migrations have not been run against the user's Supabase project. Do not treat this audit as confirmation that the live deployment or database is healthy.

After extracting the package, run:

```bash
npm install --legacy-peer-deps
npm run lint
npm run build
```

Then test login, create/edit gallery, upload/reorder/delete photos, public password unlock, client selections, gallery lock/reopen, public booking, checkout, Stripe webhook, invoices, and mobile navigation with the real environment variables.
