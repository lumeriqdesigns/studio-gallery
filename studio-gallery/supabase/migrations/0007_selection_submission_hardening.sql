-- Harden client proofing submissions against invalid IDs and concurrent submits.
-- The row lock serialises submissions so lock_after_submit accepts only the first one.
create or replace function public.validate_gallery_selection_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_gallery record;
begin
  if coalesce(cardinality(new.selected_photo_ids), 0) < 1
     or cardinality(new.selected_photo_ids) > 500 then
    raise exception 'Select between 1 and 500 photos.';
  end if;

  select g.is_published, g.selections_locked, g.expires_at, g.selection_policy
    into target_gallery
  from public.galleries g
  where g.id = new.gallery_id
  for update;

  if not found then
    raise exception 'This gallery is not accepting selections.';
  end if;

  if target_gallery.is_published is distinct from true
     or target_gallery.selections_locked is distinct from false
     or (target_gallery.expires_at is not null and target_gallery.expires_at <= now()) then
    raise exception 'This gallery is not accepting selections.';
  end if;

  if exists (
    select 1
    from unnest(new.selected_photo_ids) as selected(photo_id)
    where not exists (
      select 1 from public.photos p
      where p.id = selected.photo_id and p.gallery_id = new.gallery_id
    )
  ) then
    raise exception 'One or more selected photos do not belong to this gallery';
  end if;

  return new;
end;
$$;
