-- Keeps the name a photo had when it was uploaded, so downloads use the same one.
alter table public.photos add column if not exists file_name text;
