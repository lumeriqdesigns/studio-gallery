alter table public.invoices
  add column if not exists issue_date date not null default current_date,
  add column if not exists subject text,
  add column if not exists discount numeric(12,2) not null default 0 check (discount >= 0),
  add column if not exists tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  add column if not exists notes text,
  add column if not exists terms text,
  add column if not exists payment_reference text,
  add column if not exists paid_at timestamptz;
