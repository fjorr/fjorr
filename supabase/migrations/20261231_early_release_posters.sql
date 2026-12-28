-- While supporters watch a film early, everyone else sees its poster as coming soon.
-- This hands out only what the poster shows. The video, subtitles, description and credits stay
-- with the film itself, which only supporters can read until it's live.

create or replace function public.early_film_posters(p_locale text default 'en')
returns table (
  id uuid,
  slug text,
  name text,
  teaser text,
  story_date text,
  location text,
  runtime integer,
  release_date timestamptz,
  hero_wide text,
  hero_clsx text,
  hero_tall text,
  blok_wide text,
  blok_tall text,
  blok_ogrf text,
  title_art_code text,
  title_art_hex text,
  title_art_scale numeric,
  sponsor text,
  rating text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    f.id,
    f.slug::text,
    coalesce(nullif(trim(tr.name), ''), f.name)::text,
    coalesce(nullif(trim(tr.teaser), ''), f.teaser)::text,
    f.story_date::text,
    coalesce(nullif(trim(tr.location), ''), nullif(array_to_string(f.location, ', '), ''))::text,
    f.runtime::integer,
    f.release_date::timestamptz,
    f.hero_wide::text,
    f.hero_clsx::text,
    f.hero_tall::text,
    f.blok_wide::text,
    f.blok_tall::text,
    coalesce(nullif(trim(tr.blok_ogrf), ''), f.blok_ogrf)::text,
    coalesce(nullif(trim(tr.title_art_code), ''), f.title_art_code)::text,
    f.title_art_hex::text,
    f.title_art_scale::numeric,
    s.name::text,
    r.name::text
  from public.film f
  left join public.film_translation tr on tr.film_id = f.id and tr.locale::text = p_locale
  left join public.creator s on s.id = f.sponsor_id
  left join public.rating r on r.id = f.rating
  where f.status = 'early'
  order by f.release_date asc nulls last, f.name;
$$;

grant execute on function public.early_film_posters(text) to anon, authenticated;
