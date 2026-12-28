-- Early release: supporters can watch a film before it's public.
-- A film's status can now be 'early'. Everyone still sees only 'live' films; supporters also see
-- early ones, with their subtitles and credits, which follow the film's own rule. Search, the home
-- page, the feed and the sitemap keep showing live films only.

alter table public.film drop constraint film_status_check;
alter table public.film add constraint film_status_check
  check (status = any (array['live'::text, 'early'::text, 'draft'::text, 'archived'::text]));

-- The same rule as isBureauxActive in lib/bureaux-status.ts: paying, or given a seat.
-- It only ever answers about the person asking.
create or replace function public.is_supporter()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.bureaux_memberships m
    where m.user_id = auth.uid()
      and (
        m.status in ('active', 'past_due')
        or (
          m.status = 'canceled'
          and m.current_period_end is not null
          and m.current_period_end > now()
        )
      )
  );
$$;

revoke execute on function public.is_supporter() from public, anon;
grant execute on function public.is_supporter() to authenticated;

create policy "Supporters read early"
  on public.film
  for select
  to authenticated
  using (status = 'early' and (select public.is_supporter()));
