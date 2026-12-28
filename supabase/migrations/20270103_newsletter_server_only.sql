-- Apply only once the site that subscribes people from the server is live on www.
-- Until then the old subscribe form still writes to this table from the visitor's side.
-- After this, nobody can add addresses except through the form and its checks.

drop policy if exists "Public can join the list" on public.intel_list;
drop policy if exists "Allow public select for duplicate check" on public.intel_list;
drop policy if exists "Admins can see the list" on public.intel_list;
revoke all on table public.intel_list from public, anon, authenticated;
