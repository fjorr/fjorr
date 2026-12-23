-- The site reads translations with the public key. The read policies already exist,
-- but the tables were never granted to it, so only the master key could read them.

grant select on
  public.film_translation,
  public.artifact_translation,
  public.theme_translation,
  public.tag_translation,
  public.collection_translation,
  public.credit_role,
  public.credit_role_translation
to anon, authenticated;

alter table public.artifact_translation enable row level security;
alter table public.tag_translation enable row level security;
alter table public.collection_translation enable row level security;

drop policy if exists "Public read artifact_translation" on public.artifact_translation;
create policy "Public read artifact_translation"
  on public.artifact_translation for select to anon, authenticated using (true);

drop policy if exists "Public read tag_translation" on public.tag_translation;
create policy "Public read tag_translation"
  on public.tag_translation for select to anon, authenticated using (true);

drop policy if exists "Public read collection_translation" on public.collection_translation;
create policy "Public read collection_translation"
  on public.collection_translation for select to anon, authenticated using (true);
