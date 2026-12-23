-- Which paid options a gallery offers. Empty means nothing is for sale.
alter table public.galleries
  add column if not exists paid_products text[] not null default '{}';

-- Keep digital downloads on where the studio had already switched them on.
update public.galleries set paid_products = '{digital}'
where sell_digital and paid_products = '{}';
