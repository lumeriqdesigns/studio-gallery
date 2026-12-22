-- Public gallery content is now served by server routes. Do not expose gallery
-- password hashes or photo storage paths through the anonymous PostgREST API.
drop policy if exists "Public read published galleries" on public.galleries;
drop policy if exists "Public read photos of published galleries" on public.photos;

-- Client submissions now go through the access-token-validated server route.
drop policy if exists "Public submit selections to open galleries"
  on public.gallery_selection_submissions;

-- Public booking submissions now go through a validated server endpoint.
-- Remove direct anonymous writes so clients cannot create arbitrary CRM rows.
drop policy if exists "Public insert clients for booking" on public.clients;
drop policy if exists "Public insert inquiry bookings" on public.bookings;
