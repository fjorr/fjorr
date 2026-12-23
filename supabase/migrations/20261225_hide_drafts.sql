-- Only films and artifacts marked live can be seen with the public key. Drafts and
-- archived ones, and everything attached to them, are visible only to the secret key.
-- The site reads with the public key, so its pages, feed, sitemap and search all follow.
--
-- "exists (select ... from film)" is enough in the policies below: that inner select obeys
-- the film policy too, so it only finds live films.

drop policy if exists "Allow Public Read" on public.film;
drop policy if exists "Public read live" on public.film;
create policy "Public read live" on public.film
  for select to anon, authenticated
  using (status = 'live');

drop policy if exists "Allow Public Read" on public.artifact;
drop policy if exists "Public read live" on public.artifact;
create policy "Public read live" on public.artifact
  for select to anon, authenticated
  using (status = 'live');

drop policy if exists "Public read film_translation" on public.film_translation;
drop policy if exists "Public read live" on public.film_translation;
create policy "Public read live" on public.film_translation
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = film_translation.film_id));

drop policy if exists "Public read artifact_translation" on public.artifact_translation;
drop policy if exists "Public read live" on public.artifact_translation;
create policy "Public read live" on public.artifact_translation
  for select to anon, authenticated
  using (exists (select 1 from public.artifact a where a.id = artifact_translation.artifact_id));

drop policy if exists "Allow Public Read" on public.film_artifact;
drop policy if exists "Public read live" on public.film_artifact;
create policy "Public read live" on public.film_artifact
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = film_artifact.film_id)
    and exists (select 1 from public.artifact a where a.id = film_artifact.artifact_id));

drop policy if exists "Allow Public Read" on public.film_related;
drop policy if exists "Public read live" on public.film_related;
create policy "Public read live" on public.film_related
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = film_related.parent_film_id)
    and exists (select 1 from public.film f where f.id = film_related.related_film_id));

drop policy if exists "Film process images are publicly readable" on public.film_process;
drop policy if exists "Public read live" on public.film_process;
create policy "Public read live" on public.film_process
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = film_process.film_id));

drop policy if exists "Film versions are publicly readable" on public.film_version;
drop policy if exists "Public read live" on public.film_version;
create policy "Public read live" on public.film_version
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = film_version.film_id));

drop policy if exists "Allow Public Read" on public.transcript;
drop policy if exists "Allow public read access" on public.transcript;
drop policy if exists "Public read live" on public.transcript;
create policy "Public read live" on public.transcript
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = transcript.film_id));

drop policy if exists "Allow Public Read" on public.language_subtitle;
drop policy if exists "Public read live" on public.language_subtitle;
create policy "Public read live" on public.language_subtitle
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = language_subtitle.film_id));

drop policy if exists "Allow Public Read" on public.language_audio;
drop policy if exists "Public read live" on public.language_audio;
create policy "Public read live" on public.language_audio
  for select to anon, authenticated
  using (exists (select 1 from public.film f where f.id = language_audio.film_id));

drop policy if exists "Allow Public Read" on public.creator_map;
drop policy if exists "Public read live" on public.creator_map;
create policy "Public read live" on public.creator_map
  for select to anon, authenticated
  using ((film_id is null or exists (select 1 from public.film f where f.id = creator_map.film_id))
    and (artifact_id is null or exists (select 1 from public.artifact a where a.id = creator_map.artifact_id)));

drop policy if exists "Allow Public Read" on public.tag_map;
drop policy if exists "Public read live" on public.tag_map;
create policy "Public read live" on public.tag_map
  for select to anon, authenticated
  using ((film_id is null or exists (select 1 from public.film f where f.id = tag_map.film_id))
    and (artifact_id is null or exists (select 1 from public.artifact a where a.id = tag_map.artifact_id)));

drop policy if exists "Allow Public Read" on public.collection_map;
drop policy if exists "Public read live" on public.collection_map;
create policy "Public read live" on public.collection_map
  for select to anon, authenticated
  using ((film_id is null or exists (select 1 from public.film f where f.id = collection_map.film_id))
    and (artifact_id is null or exists (select 1 from public.artifact a where a.id = collection_map.artifact_id)));

-- Search runs with full rights, so drafts are kept out of its table instead.

CREATE OR REPLACE FUNCTION public.sync_artifact_to_search(p_artifact_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_artifact record;
  v_creators text;
  v_combined_content text;
  v_release date;
begin
  select a.*
  into v_artifact
  from public.artifact a
  where a.id = p_artifact_id;

  if not found or v_artifact.status is distinct from 'live' then
    delete from public.search
    where internal_id = p_artifact_id
      and item_type = 'artifact';
    return;
  end if;

  select string_agg(name, ', ' order by min_sort)
  into v_creators
  from (
    select c.name, min(cm.sort_order) as min_sort
    from public.creator_map cm
    join public.creator c on c.id = cm.creator_id
    where cm.artifact_id = p_artifact_id
      and c.name is not null
      and length(trim(c.name)) > 0
    group by c.name
  ) creators;

  v_release := coalesce(v_artifact.release_date, v_artifact.created_at)::date;

  v_combined_content := concat_ws(
    ' ',
    nullif(trim(v_artifact.name), ''),
    nullif(trim(v_artifact.teaser), ''),
    nullif(trim(v_artifact.description), ''),
    nullif(trim(v_artifact.quote), ''),
    nullif(trim(v_artifact.label), ''),
    v_creators,
    'artifact'
  );

  insert into public.search (
    internal_id,
    item_type,
    slug,
    name,
    teaser,
    blok_tall,
    search_content,
    release_date,
    rating,
    theme,
    theme_slug,
    runtime,
    creator,
    label
  ) values (
    v_artifact.id,
    'artifact',
    v_artifact.slug,
    v_artifact.name,
    v_artifact.teaser,
    v_artifact.blok_tall,
    v_combined_content,
    v_release,
    null,
    null,
    null,
    null,
    v_creators,
    v_artifact.label
  )
  on conflict (internal_id) do update set
    item_type = excluded.item_type,
    slug = excluded.slug,
    name = excluded.name,
    teaser = excluded.teaser,
    blok_tall = excluded.blok_tall,
    search_content = excluded.search_content,
    release_date = excluded.release_date,
    rating = excluded.rating,
    theme = excluded.theme,
    theme_slug = excluded.theme_slug,
    runtime = excluded.runtime,
    creator = excluded.creator,
    label = excluded.label,
    updated_at = now();
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_artifact_to_search(p_artifact_id uuid, p_locale text DEFAULT 'en'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_locale text := coalesce(nullif(trim(p_locale), ''), 'en');
  v_artifact record;
  v_tr record;
  v_name text;
  v_teaser text;
  v_description text;
  v_quote text;
  v_label text;
  v_creators text;
  v_combined_content text;
  v_release date;
begin
  select a.* into v_artifact from public.artifact a where a.id = p_artifact_id;

  if not found or v_artifact.status is distinct from 'live' then
    delete from public.search where internal_id = p_artifact_id and item_type = 'artifact';
    return;
  end if;

  v_name := v_artifact.name;
  v_teaser := v_artifact.teaser;
  v_description := v_artifact.description;
  v_quote := v_artifact.quote;
  v_label := v_artifact.label;

  if v_locale <> 'en' then
    select * into v_tr
    from public.artifact_translation atr
    where atr.artifact_id = p_artifact_id and atr.locale::text = v_locale
    limit 1;

    if found then
      if nullif(trim(v_tr.name), '') is not null then v_name := v_tr.name; end if;
      if nullif(trim(v_tr.teaser), '') is not null then v_teaser := v_tr.teaser; end if;
      if nullif(trim(v_tr.description), '') is not null then v_description := v_tr.description; end if;
      if nullif(trim(v_tr.quote), '') is not null then v_quote := v_tr.quote; end if;
      if nullif(trim(v_tr.label), '') is not null then v_label := v_tr.label; end if;
    end if;
  end if;

  select string_agg(name, ', ' order by min_sort)
  into v_creators
  from (
    select c.name, min(cm.sort_order) as min_sort
    from public.creator_map cm
    join public.creator c on c.id = cm.creator_id
    where cm.artifact_id = p_artifact_id
      and c.name is not null
      and length(trim(c.name)) > 0
    group by c.name
  ) creators;

  v_release := coalesce(v_artifact.release_date, v_artifact.created_at)::date;

  v_combined_content := concat_ws(
    ' ',
    nullif(trim(v_name), ''),
    nullif(trim(v_teaser), ''),
    nullif(trim(v_description), ''),
    nullif(trim(v_quote), ''),
    nullif(trim(v_label), ''),
    v_creators,
    'artifact'
  );

  insert into public.search (
    internal_id, item_type, locale, slug, name, teaser, blok_tall,
    search_content, release_date, rating, theme, theme_slug, runtime, creator, label
  ) values (
    v_artifact.id, 'artifact', v_locale, v_artifact.slug, v_name, v_teaser, v_artifact.blok_tall,
    v_combined_content, v_release, null, null, null, null, v_creators, v_label
  )
  on conflict (internal_id, locale) do update set
    item_type = excluded.item_type,
    slug = excluded.slug,
    name = excluded.name,
    teaser = excluded.teaser,
    blok_tall = excluded.blok_tall,
    search_content = excluded.search_content,
    release_date = excluded.release_date,
    rating = excluded.rating,
    theme = excluded.theme,
    theme_slug = excluded.theme_slug,
    runtime = excluded.runtime,
    creator = excluded.creator,
    label = excluded.label,
    updated_at = now();
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_film_to_search(p_film_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_film record;
  v_creators text;
  v_theme_name text;
  v_theme_slug text;
  v_rating_name text;
  v_tags text;
  v_transcript text;
  v_location text;
  v_combined_content text;
begin
  select f.*
  into v_film
  from public.film f
  where f.id = p_film_id;

  if not found or v_film.status is distinct from 'live' then
    delete from public.search where internal_id = p_film_id and item_type = 'film';
    return;
  end if;

  select t.name, t.slug into v_theme_name, v_theme_slug
  from public.theme t
  where t.id = v_film.theme
  limit 1;

  select r.name into v_rating_name
  from public.rating r
  where r.id = v_film.rating
  limit 1;

  select string_agg(name, ', ' order by min_sort)
  into v_creators
  from (
    select c.name, min(cm.sort_order) as min_sort
    from public.creator_map cm
    join public.creator c on c.id = cm.creator_id
    where cm.film_id = p_film_id
      and c.name is not null
      and length(trim(c.name)) > 0
    group by c.name
  ) creators;

  select string_agg(t.name, ' ' order by t.name)
  into v_tags
  from public.tag_map tm
  join public.tag t on t.id = tm.tag_id
  where tm.film_id = p_film_id
    and t.name is not null;

  select left(public.clean_vtt(tr.content), 12000)
  into v_transcript
  from public.transcript tr
  where tr.film_id = p_film_id
    and tr.language_code = 'en'
  order by length(coalesce(tr.content, '')) desc
  limit 1;

  v_location := nullif(array_to_string(v_film.location, ', '), '');

  v_combined_content := concat_ws(
    ' ',
    nullif(trim(v_film.name), ''),
    nullif(trim(v_film.teaser), ''),
    nullif(trim(v_film.description), ''),
    nullif(trim(v_film.note), ''),
    nullif(trim(v_film.story_date), ''),
    v_location,
    v_creators,
    v_rating_name,
    v_theme_name,
    v_tags,
    'film',
    v_transcript
  );

  insert into public.search (
    internal_id,
    item_type,
    slug,
    name,
    teaser,
    blok_tall,
    search_content,
    release_date,
    rating,
    theme,
    theme_slug,
    runtime,
    creator,
    label
  ) values (
    v_film.id,
    'film',
    v_film.slug,
    v_film.name,
    v_film.teaser,
    v_film.blok_tall,
    v_combined_content,
    v_film.release_date::date,
    v_rating_name,
    v_theme_name,
    v_theme_slug,
    v_film.runtime,
    v_creators,
    null
  )
  on conflict (internal_id) do update set
    item_type = excluded.item_type,
    slug = excluded.slug,
    name = excluded.name,
    teaser = excluded.teaser,
    blok_tall = excluded.blok_tall,
    search_content = excluded.search_content,
    release_date = excluded.release_date,
    rating = excluded.rating,
    theme = excluded.theme,
    theme_slug = excluded.theme_slug,
    runtime = excluded.runtime,
    creator = excluded.creator,
    label = excluded.label,
    updated_at = now();
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_film_to_search(p_film_id uuid, p_locale text DEFAULT 'en'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_locale text := coalesce(nullif(trim(p_locale), ''), 'en');
  v_film record;
  v_tr record;
  v_name text;
  v_teaser text;
  v_description text;
  v_note text;
  v_story_date text;
  v_creators text;
  v_theme_name text;
  v_theme_slug text;
  v_rating_name text;
  v_tags text;
  v_transcript text;
  v_location text;
  v_combined_content text;
  v_transcript_lang text;
begin
  select f.* into v_film from public.film f where f.id = p_film_id;

  if not found or v_film.status is distinct from 'live' then
    delete from public.search where internal_id = p_film_id and item_type = 'film';
    return;
  end if;

  v_name := v_film.name;
  v_teaser := v_film.teaser;
  v_description := v_film.description;
  v_note := v_film.note;
  v_story_date := v_film.story_date;
  v_location := nullif(array_to_string(v_film.location, ', '), '');

  if v_locale <> 'en' then
    select * into v_tr
    from public.film_translation ft
    where ft.film_id = p_film_id and ft.locale::text = v_locale
    limit 1;

    if found then
      if nullif(trim(v_tr.name), '') is not null then v_name := v_tr.name; end if;
      if nullif(trim(v_tr.teaser), '') is not null then v_teaser := v_tr.teaser; end if;
      if nullif(trim(v_tr.description), '') is not null then v_description := v_tr.description; end if;
      if nullif(trim(v_tr.note), '') is not null then v_note := v_tr.note; end if;
      if nullif(trim(v_tr.location), '') is not null then v_location := v_tr.location; end if;
    end if;
  end if;

  select t.name, t.slug into v_theme_name, v_theme_slug
  from public.theme t
  where t.id = v_film.theme
  limit 1;

  if v_locale <> 'en' and v_film.theme is not null then
    select tt.name into v_theme_name
    from public.theme_translation tt
    where tt.theme_id = v_film.theme and tt.locale::text = v_locale
      and nullif(trim(tt.name), '') is not null
    limit 1;
  end if;

  select r.name into v_rating_name
  from public.rating r
  where r.id = v_film.rating
  limit 1;

  select string_agg(name, ', ' order by min_sort)
  into v_creators
  from (
    select c.name, min(cm.sort_order) as min_sort
    from public.creator_map cm
    join public.creator c on c.id = cm.creator_id
    where cm.film_id = p_film_id
      and c.name is not null
      and length(trim(c.name)) > 0
    group by c.name
  ) creators;

  select string_agg(t.name, ' ' order by t.name)
  into v_tags
  from public.tag_map tm
  join public.tag t on t.id = tm.tag_id
  where tm.film_id = p_film_id
    and t.name is not null;

  -- Prefer transcript in this locale; fall back to English.
  v_transcript_lang := case
    when v_locale in ('en', 'es', 'fr', 'it', 'ja') then v_locale
    else 'en'
  end;

  select left(public.clean_vtt(tr.content), 12000)
  into v_transcript
  from public.transcript tr
  where tr.film_id = p_film_id
    and tr.language_code in (v_transcript_lang, 'en')
  order by case when tr.language_code = v_transcript_lang then 0 else 1 end,
           length(coalesce(tr.content, '')) desc
  limit 1;

  v_combined_content := concat_ws(
    ' ',
    nullif(trim(v_name), ''),
    nullif(trim(v_teaser), ''),
    nullif(trim(v_description), ''),
    nullif(trim(v_note), ''),
    nullif(trim(v_story_date), ''),
    v_location,
    v_creators,
    v_rating_name,
    v_theme_name,
    v_tags,
    'film',
    v_transcript
  );

  insert into public.search (
    internal_id, item_type, locale, slug, name, teaser, blok_tall,
    search_content, release_date, rating, theme, theme_slug, runtime, creator, label
  ) values (
    v_film.id, 'film', v_locale, v_film.slug, v_name, v_teaser, v_film.blok_tall,
    v_combined_content, v_film.release_date::date, v_rating_name, v_theme_name,
    v_theme_slug, v_film.runtime, v_creators, null
  )
  on conflict (internal_id, locale) do update set
    item_type = excluded.item_type,
    slug = excluded.slug,
    name = excluded.name,
    teaser = excluded.teaser,
    blok_tall = excluded.blok_tall,
    search_content = excluded.search_content,
    release_date = excluded.release_date,
    rating = excluded.rating,
    theme = excluded.theme,
    theme_slug = excluded.theme_slug,
    runtime = excluded.runtime,
    creator = excluded.creator,
    label = excluded.label,
    updated_at = now();
end;
$function$;

delete from public.search s
where (s.item_type = 'film' and not exists (select 1 from public.film f where f.id = s.internal_id and f.status = 'live'))
   or (s.item_type = 'artifact' and not exists (select 1 from public.artifact a where a.id = s.internal_id and a.status = 'live'));
