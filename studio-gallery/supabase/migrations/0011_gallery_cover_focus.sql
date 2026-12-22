-- Focal point (percentages) used to crop the gallery cover on different screens.
alter table public.galleries
  add column if not exists cover_focus_x smallint check (cover_focus_x between 0 and 100),
  add column if not exists cover_focus_y smallint check (cover_focus_y between 0 and 100);
