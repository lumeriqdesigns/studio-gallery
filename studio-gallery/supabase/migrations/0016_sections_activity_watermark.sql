-- Requires 0013 (is_studio_admin).
alter table public.photos
  add column if not exists section text,
  add column if not exists watermarked_path text;

create table if not exists public.gallery_activity (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  photo_id uuid references public.photos(id) on delete cascade,
  visitor_hash text not null,
  kind text not null check (kind in ('view', 'favorite')),
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create unique index if not exists gallery_activity_view_idx
  on public.gallery_activity (gallery_id, visitor_hash, day) where kind = 'view';
create unique index if not exists gallery_activity_favorite_idx
  on public.gallery_activity (gallery_id, visitor_hash, photo_id) where kind = 'favorite';

-- Only the server writes here; the studio reads totals through the function below.
alter table public.gallery_activity enable row level security;
revoke all on public.gallery_activity from anon, authenticated;

create or replace function public.gallery_activity_stats(p_gallery_id uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select case when not public.is_studio_admin() then null else json_build_object(
    'visitors', (select count(distinct visitor_hash) from gallery_activity where gallery_id = p_gallery_id and kind = 'view'),
    'visits', (select count(*) from gallery_activity where gallery_id = p_gallery_id and kind = 'view'),
    'favorites', (select count(*) from gallery_activity where gallery_id = p_gallery_id and kind = 'favorite'),
    'downloads', (select count(*) from gallery_download_events where gallery_id = p_gallery_id),
    'downloaders', (select count(distinct session_hash) from gallery_download_events where gallery_id = p_gallery_id),
    'top', (
      select coalesce(json_agg(t), '[]'::json) from (
        select photo_id,
          count(*) filter (where kind = 'favorite') as favorites,
          count(*) filter (where kind = 'download') as downloads
        from (
          select photo_id, kind from gallery_activity where gallery_id = p_gallery_id and kind = 'favorite'
          union all
          select photo_id, 'download' from gallery_download_events where gallery_id = p_gallery_id
        ) x
        group by photo_id
        order by count(*) desc
        limit 6
      ) t
    )
  ) end
$$;
revoke all on function public.gallery_activity_stats(uuid) from public, anon;
grant execute on function public.gallery_activity_stats(uuid) to authenticated;
