-- The studio chooses, per gallery, whether clients can buy a digital download.
alter table public.galleries
  add column if not exists sell_digital boolean not null default false;
