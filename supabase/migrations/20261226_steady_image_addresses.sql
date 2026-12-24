-- A film's image addresses used to change on every save, even a fixed typo, so visitors
-- downloaded every picture again. Now they're filled in for a new film (or a new slug), and
-- after that only sending a picture changes its address.
create or replace function public.generate_asset_urls()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  base text;
  v text;
begin
  if coalesce(new.slug, '') = '' or (tg_op = 'UPDATE' and new.slug is not distinct from old.slug) then
    return new;
  end if;
  base := 'https://media.fjorr.com/films/' || new.slug || '/fjorr-' || new.slug;
  v := '?v=' || extract(epoch from coalesce(new.updated_at, now()))::int::text;
  new.hero_wide := base || '-hero-wide.avif' || v;
  new.hero_clsx := base || '-hero-clsx.avif' || v;
  new.hero_tall := base || '-hero-tall.avif' || v;
  new.blok_wide := base || '-blok-wide.avif' || v;
  new.blok_tall := base || '-blok-tall.avif' || v;
  new.blok_ogrf := base || '-blok-ogrf.jpg' || v;
  return new;
end;
$$;
