-- Members can nominate at any time, two per calendar quarter (UTC), with no Slate cycle open.
-- New nominations have no cycle. Older ones keep theirs.
-- Also carries the 40-character minimum and the owner's exemption from the limit.

alter table public.slate_prompt alter column cycle_id drop not null;

create or replace function public.slate_submit_prompt(p_title text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  title text;
  body text;
  n integer;
  member_no integer;
  unlimited boolean := false;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'code', 'signedOut');
  end if;

  if not public.slate_member_active(uid) then
    return jsonb_build_object('ok', false, 'code', 'notMember');
  end if;

  title := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  body := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));

  if char_length(title) < 1 or char_length(title) > 50
     or char_length(body) < 40 or char_length(body) > 500 then
    return jsonb_build_object('ok', false, 'code', 'invalid');
  end if;

  select lower(u.email) = 'thor@fjorr.com' into unlimited
  from auth.users u
  where u.id = uid;

  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select count(*) into n
  from public.slate_prompt p
  where p.user_id = uid
    and p.created_at >= date_trunc('quarter', now() at time zone 'utc') at time zone 'utc';

  if not coalesce(unlimited, false) and n >= 2 then
    return jsonb_build_object('ok', false, 'code', 'limit', 'remaining', 0);
  end if;

  select m.bureaux_number into member_no
  from public.bureaux_memberships m
  where m.user_id = uid
    and m.bureaux_number is not null
  limit 1;

  insert into public.slate_prompt (user_id, title, body, member_number)
  values (uid, title, body, member_no);

  return jsonb_build_object(
    'ok', true,
    'code', 'ok',
    'remaining', case when unlimited then 1 else 1 - n end
  );
end;
$$;
