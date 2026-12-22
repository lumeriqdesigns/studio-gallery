-- Client photo proofing and selection workflow
alter table public.galleries
  add column if not exists selection_policy text not null default 'editable'
    check (selection_policy in ('editable', 'lock_after_submit')),
  add column if not exists selections_locked boolean not null default false;

comment on column public.galleries.selection_policy is
  'editable: client may submit revisions until admin locks; lock_after_submit: first submission locks the gallery.';

create table if not exists public.gallery_selection_submissions (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  selected_photo_ids uuid[] not null default '{}',
  notes text,
  status text not null default 'submitted'
    check (status in ('submitted', 'in_progress', 'completed', 'delivered')),
  created_at timestamptz not null default now()
);

create index if not exists gallery_selection_submissions_gallery_idx
  on public.gallery_selection_submissions(gallery_id, created_at desc);

alter table public.gallery_selection_submissions enable row level security;

-- Public clients may submit only to a published, unlocked gallery.
create policy "Public submit selections to open galleries"
  on public.gallery_selection_submissions for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.galleries g
      where g.id = gallery_id
        and g.is_published = true
        and g.selections_locked = false
        and (g.expires_at is null or g.expires_at > now())
    )
  );

-- Only signed-in studio admins can review and manage submissions.
create policy "Admin read gallery selections"
  on public.gallery_selection_submissions for select
  to authenticated using (true);

create policy "Admin update gallery selections"
  on public.gallery_selection_submissions for update
  to authenticated using (true) with check (true);

-- Verify every selected photo belongs to the target gallery before accepting it.
create or replace function public.validate_gallery_selection_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

drop trigger if exists gallery_selection_submission_validate on public.gallery_selection_submissions;
create trigger gallery_selection_submission_validate
before insert on public.gallery_selection_submissions
for each row execute function public.validate_gallery_selection_submission();


-- Lock after the insert has passed its public RLS check.
create or replace function public.lock_gallery_after_selection_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.galleries
  set selections_locked = true
  where id = new.gallery_id and selection_policy = 'lock_after_submit';
  return new;
end;
$$;

drop trigger if exists gallery_selection_submission_lock on public.gallery_selection_submissions;
create trigger gallery_selection_submission_lock
after insert on public.gallery_selection_submissions
for each row execute function public.lock_gallery_after_selection_submission();
