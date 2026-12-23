-- The database calls our Edge Functions when a film, artifact, theme, tag, collection,
-- credit role or social post changes. The key for that used to be written into these
-- triggers. It now lives in Vault under the name fjorr_function_key, and nowhere else here.

create or replace function public.call_edge_function(function_name text, body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  function_key text;
begin
  select decrypted_secret into function_key
  from vault.decrypted_secrets
  where name = 'fjorr_function_key';

  -- A missing key must never stop a film from saving.
  if function_key is null then
    raise warning 'fjorr_function_key is not in Vault, so % was not called', function_name;
    return;
  end if;

  perform net.http_post(
    url := 'https://ecxnhbtaqhaxxvgztxse.supabase.co/functions/v1/' || function_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', function_key),
    body := body,
    -- Ten languages take a while. This runs in the background, so saving never waits for it.
    timeout_milliseconds := 120000
  );
end;
$$;

revoke all on function public.call_edge_function(text, jsonb) from public, anon, authenticated;

create or replace function public.trigger_cms_translation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name in ('artifact', 'theme', 'credit_role', 'tag', 'collection') then
    perform public.call_edge_function(
      'translate-' || replace(tg_table_name, '_', '-'),
      jsonb_build_object('record', row_to_json(new), 'type', tg_op, 'table', tg_table_name)
    );
  end if;
  return new;
end;
$$;

create or replace function public.trigger_translate_film()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.call_edge_function(
    'translate-film',
    jsonb_build_object(
      'film_id', new.id,
      'record', row_to_json(new),
      'old_record', case when tg_op = 'UPDATE' then row_to_json(old) else null end,
      'type', tg_op,
      'table', tg_table_name,
      'schema', tg_table_schema
    )
  );
  return new;
end;
$$;

create or replace function public.trigger_outstand_pipeline()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.call_edge_function(
    'outstand-pipeline',
    jsonb_build_object(
      'record', row_to_json(new),
      'old_record', null,
      'type', tg_op,
      'table', tg_table_name,
      'schema', tg_table_schema
    )
  );
  return new;
end;
$$;

drop trigger if exists trigger_outstand_pipeline on public.social;
create trigger trigger_outstand_pipeline
  after insert on public.social
  for each row execute function public.trigger_outstand_pipeline();
