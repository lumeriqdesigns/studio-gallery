# Studio Gallery

Full-featured client gallery and business management web app for photographers (Pixieset-style).

**Tech stack:** Next.js 15 (App Router + TypeScript) · Supabase (Auth, DB, Storage) · Tailwind CSS · Stripe · Vercel

---

## Feature progress

| # | Feature                    | Status   |
|---|----------------------------|----------|
| 1 | Photographer authentication| ✅ Done  |
| 2 | Client galleries           | ✅ Done  |
| 3 | Client-side gallery UX     | ✅ Done  |
| 4 | Online store (Stripe)      | ✅ Done  |
| 5 | Booking                    | ✅ Done  |
| 6 | Invoicing                  | ✅ Done  |
| 7 | Client CRM                 | ✅ Done  |
| 8 | Client photo selections    | ✅ Added — run migrations 0006–0007 |
| 9 | Private image delivery     | ✅ Added — run migrations 0008–0010 |
| 10 | Bento / glass UI refresh  | ✅ Added in app source |

---

## Setup

### 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com)
2. Copy **Project URL**, **anon key**, and **service_role key** (Settings → API)

### 2. Set up the database schema

Choose **one** baseline for a fresh Supabase project; do not run both baseline files:

- Recommended fresh setup: run `supabase/migrations/0002_core_tables.sql`. It creates the core tables, enums, RLS policies, the `gallery-photos` bucket, and the per-gallery download-control columns.
- If you already ran the older `0001_init.sql`, do not run `0002_core_tables.sql` afterward. Continue with the client-selection and private-storage migrations below.

If your database was created from an older copy of `0002_core_tables.sql`, run `0004_gallery_download_control.sql` and `0005_max_downloads.sql` to add the download-control columns. `0003_public_booking.sql` is optional when using `0002`; it is now safe to rerun and only recreates the public booking insert policies.

### 3. Create the admin user

Authentication → Users → Add user (email + password). Optionally disable public sign-ups.

### 4. Environment variables

**Local** — copy `.env.local.example` to `.env.local` and fill in values.

**Vercel** — Settings → Environment Variables (Production + Preview):

| Name | Notes |
|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Must include `https://` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (server only) |
| `NEXT_PUBLIC_APP_URL` | Your Vercel URL, e.g. `https://studio.vercel.app` |
| `STRIPE_SECRET_KEY` | From Stripe Dashboard |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional for future embedded UI |
| `STRIPE_WEBHOOK_SECRET` | From Stripe webhook endpoint |

### 5. Stripe webhook

1. Stripe Dashboard → Developers → Webhooks → Add endpoint  
2. URL: `https://your-app.vercel.app/api/webhooks/stripe`  
3. Events: `checkout.session.completed`  
4. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`

### 6. Install & run

```bash
npm install --legacy-peer-deps
npm run dev
```

---

## App map

| Path | Who | Purpose |
|------|-----|---------|
| `/login` | Admin | Sign in |
| `/admin` | Admin | Dashboard with live counts |
| `/admin/galleries` | Admin | List / create / edit galleries + photo upload |
| `/admin/clients` | Admin | CRM list + detail with activity |
| `/admin/bookings` | Admin | Bookings by status |
| `/admin/invoices` | Admin | Invoices + Stripe payment link |
| `/admin/orders` | Admin | Store orders + mark fulfilled |
| `/g/[slug]` | Client | Public gallery: grid, lightbox, favorites, cart, checkout |

---

## Key behaviours

- **Galleries:** slug auto from title, optional password (SHA-256), optional expiry, publish toggle, multi-upload with client-side thumbnails, reorder, share link `/g/{slug}`
- **Public gallery:** password gate (sessionStorage), expired state, lightbox, per-photo download, download all, cart with digital / 8×10 / 11×14, Stripe Checkout
- **Invoices:** line-item builder, “Send” creates Stripe Checkout session and marks `sent`; webhook marks `paid`
- **Orders:** created on checkout; webhook marks `paid`; admin can mark `fulfilled`
- **RLS:** authenticated admin has full access; anon can only read published galleries and their photos

---

## Troubleshooting

| Error | Fix |
|-------|-----|
| MIDDLEWARE_INVOCATION_FAILED | Add Supabase env vars on Vercel and **redeploy** |
| Photos not showing | Confirm migration ran (bucket + policies); check `is_published` |
| Checkout fails | Set `STRIPE_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` |
| Webhook not updating status | Verify endpoint URL and `STRIPE_WEBHOOK_SECRET` |


## Client photo selection workflow

Apply the SQL migrations in two stages in the Supabase SQL Editor after your selected core schema. If using the older `0002_core_tables.sql` copy that predates download controls, run `0004_gallery_download_control.sql` and `0005_max_downloads.sql` first:

**Stage A — before deploying the updated app**

1. `0006_client_photo_selections.sql` — persistent client submissions, per-gallery selection policies, editing status, and studio lock/reopen controls.
2. `0007_selection_submission_hardening.sql` — validates submitted photo IDs and serialises first submissions to prevent simultaneous submissions from bypassing the lock-after-first-submit rule.
3. `0009_server_download_limits.sql` — creates server-side per-session download quota tracking used by the updated download endpoint.

Deploy the updated app to Vercel after Stage A.

**Stage B — immediately after the updated deployment is live**

4. `0008_private_gallery_storage.sql` — changes the `gallery-photos` bucket to private. The app issues expiring signed preview URLs through a server endpoint; password-protected galleries receive those URLs only after the server verifies the gallery password. Anonymous direct reads from the storage bucket are disabled.
5. `0010_restrict_public_gallery_metadata.sql` — removes anonymous database reads of gallery records and photo storage paths, and removes direct anonymous writes to selection history. Public gallery content and selection submissions now go through access-token-validated server routes so password hashes are not sent to the browser and protected galleries cannot be submitted to by bypassing the password screen.

Do not run Stage B against the old deployment: it deliberately disables the public storage URLs and anonymous gallery queries used by the previous version. The new server routes must be live first.

In each gallery's settings choose either **Editable until I lock it** or **Lock after first submission**. The gallery detail page shows the full submission history and lets the studio lock or reopen selections. Clients can submit revised selections while the gallery is editable; each submission remains in the studio history.

### Image protection notes

- Gallery originals and thumbnails are stored in a private Supabase Storage bucket. Previews use 12-hour signed URLs created server-side; original download URLs are issued only after an explicit download request.
- Password-protected gallery previews and download access are issued only after the server validates the password. Gallery password hashes are not sent to the browser, and anonymous PostgREST reads of gallery rows and photo paths are disabled. Download quotas are tracked server-side per browser access session. Do not remove `SUPABASE_SERVICE_ROLE_KEY` from the server environment; it must never be exposed as a `NEXT_PUBLIC_` variable.
- Preview-only galleries apply a studio watermark and suppress the browser context menu / drag gesture. This discourages casual saving but cannot prevent screenshots, screen recording, or copying an image while it is displayed.
- Existing public image URLs stop working after migration `0008`; the application must be redeployed with this code at the same time. If any external site or email embeds a direct Supabase public URL, replace it with the gallery link.

### Design refresh

The client gallery now uses a responsive editorial bento grid, glass-style summary and selection panels, and a more polished private-gallery experience. The admin dashboard uses bento-style cards and restrained glass surfaces. The login screen has been redesigned as a responsive split-screen studio entry with a decorative brand panel, glass login card, and show/hide password control.

## Full Studio Bento + Glassmorphism refresh

The refreshed design system is applied across the authenticated studio workspace:

- Shared studio shell with a dark editorial sidebar, responsive mobile navigation, and consistent spacing.
- Bento-style dashboard overview and translucent metric cards.
- Glass surfaces, soft borders, restrained champagne accents, and subtle ambient backgrounds across galleries, clients, bookings, invoices, orders, and settings.
- Consistent table treatments, responsive overflow, form fields, focus states, and action buttons across list, detail, create, and edit screens.
- Updated public studio landing page with a responsive editorial bento composition.
- Existing redesigned login page and client-facing photo gallery retain their dedicated visual treatments.

This is a presentation-layer refresh: existing Supabase queries, form submissions, route paths, gallery selection workflow, download controls, and delete confirmation actions are preserved.


## Debugging and security fixes in the current source

- Public booking submissions now go through `/api/public-booking`, which validates the form and uses the server-only Supabase service role. The browser no longer attempts anonymous reads/updates of client records, which were blocked by the original RLS policies.
- Gallery checkout now validates a signed gallery-access token, confirms the gallery is published and unexpired, confirms every selected photo belongs to that gallery, and derives product prices from the server-side `PRINT_PRODUCTS` catalogue. Client-supplied prices are ignored.
- Gallery preview signing failures now return a clear server error instead of silently delivering empty image URLs.
- Upload failures clean up newly uploaded storage objects and inserted photo rows where possible. Photo reordering now reports failures and attempts to restore the previous order.
- Client gallery favourites and download tracking tolerate browsers where local/session storage is unavailable.
- Login and auth callback redirects are restricted to same-site paths.

A production build and live Supabase/Stripe end-to-end tests still need to be run with the project's real environment variables and installed dependencies.
