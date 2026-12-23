-- Only accounts listed in studio_admins can manage the studio.
-- Before running: Supabase > Authentication > Users. Delete any account that is not yours.
create table if not exists public.studio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.studio_admins enable row level security;
revoke all on public.studio_admins from anon, authenticated;

-- First run only: the accounts that exist now become the admins.
insert into public.studio_admins (user_id)
select id from auth.users
where not exists (select 1 from public.studio_admins);

create or replace function public.is_studio_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.studio_admins where user_id = auth.uid()) $$;

grant execute on function public.is_studio_admin() to authenticated;

-- Restrictive policies apply on top of the existing ones.
do $$
declare t text;
begin
  foreach t in array array['clients','galleries','photos','bookings','invoices','orders','gallery_selection_submissions']
  loop
    execute format('drop policy if exists "Studio admins only" on public.%I', t);
    execute format('create policy "Studio admins only" on public.%I as restrictive for all to authenticated using (public.is_studio_admin()) with check (public.is_studio_admin())', t);
  end loop;
end $$;

drop policy if exists "Studio admins only for gallery files" on storage.objects;
create policy "Studio admins only for gallery files"
  on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'gallery-photos' or public.is_studio_admin())
  with check (bucket_id <> 'gallery-photos' or public.is_studio_admin());
