-- Optional wording for each gallery. Null shows the standard text.
alter table public.galleries
  add column if not exists download_message text,
  add column if not exists selection_message text;
