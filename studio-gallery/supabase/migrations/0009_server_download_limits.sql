-- Track unique photo downloads per signed gallery-access session.
create table if not exists public.gallery_download_events (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  session_hash text not null,
  created_at timestamptz not null default now(),
  unique (gallery_id, session_hash, photo_id)
);

create index if not exists gallery_download_events_session_idx
  on public.gallery_download_events(gallery_id, session_hash);

alter table public.gallery_download_events enable row level security;
revoke all on public.gallery_download_events from anon, authenticated;
grant all on public.gallery_download_events to service_role;

-- Atomically enforce each gallery's per-session download allowance.
create or replace function public.consume_gallery_download(
  p_gallery_id uuid,
  p_session_id text,
  p_photo_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_count integer;
  current_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_session_id, 0));

  if exists (
    select 1 from public.gallery_download_events
    where gallery_id = p_gallery_id
      and session_hash = p_session_id
      and photo_id = p_photo_id
  ) then
    return true;
  end if;

  select max_downloads into allowed_count
  from public.galleries
  where id = p_gallery_id;

  if not found then
    return false;
  end if;

  select count(*)::integer into current_count
  from public.gallery_download_events
  where gallery_id = p_gallery_id and session_hash = p_session_id;

  if allowed_count is not null and allowed_count > 0 and current_count >= allowed_count then
    return false;
  end if;

  insert into public.gallery_download_events (gallery_id, session_hash, photo_id)
  values (p_gallery_id, p_session_id, p_photo_id)
  on conflict (gallery_id, session_hash, photo_id) do nothing;

  return true;
end;
$$;

revoke all on function public.consume_gallery_download(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.consume_gallery_download(uuid, text, uuid) to service_role;
