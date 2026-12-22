-- Allow anonymous session booking form submissions.
-- Idempotent: the core schema may already have created these policies.
drop policy if exists "Public insert clients for booking" on public.clients;
drop policy if exists "Public insert inquiry bookings" on public.bookings;

create policy "Public insert clients for booking"
  on public.clients for insert
  to anon
  with check (true);

create policy "Public insert inquiry bookings"
  on public.bookings for insert
  to anon
  with check (status = 'inquiry');
