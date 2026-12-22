-- How many different people can download from a gallery (null = unlimited).
alter table public.galleries
  add column if not exists max_downloaders integer check (max_downloaders > 0);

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
  people_limit integer;
  people_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_gallery_id::text, 0));

  if exists (
    select 1 from public.gallery_download_events
    where gallery_id = p_gallery_id
      and session_hash = p_session_id
      and photo_id = p_photo_id
  ) then
    return true;
  end if;

  select max_downloads, max_downloaders into allowed_count, people_limit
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

  -- A new visitor takes one of the gallery's places; returning visitors keep theirs.
  if people_limit is not null and current_count = 0 then
    select count(distinct session_hash)::integer into people_count
    from public.gallery_download_events
    where gallery_id = p_gallery_id and session_hash like 'v:%';

    if people_count >= people_limit then
      return false;
    end if;
  end if;

  insert into public.gallery_download_events (gallery_id, session_hash, photo_id)
  values (p_gallery_id, p_session_id, p_photo_id)
  on conflict (gallery_id, session_hash, photo_id) do nothing;

  return true;
end;
$$;

revoke all on function public.consume_gallery_download(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.consume_gallery_download(uuid, text, uuid) to service_role;
