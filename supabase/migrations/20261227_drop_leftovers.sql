-- Left over from earlier versions: no trigger, page or script uses these.
drop function if exists public.set_film_media_urls();
drop function if exists public.set_artifact_media_urls();
drop function if exists public.generate_artifact_asset_urls();
drop function if exists public.sync_to_search_table();
drop function if exists public.build_film_urls();
drop function if exists public.get_complete_schema();
-- Empty, and readable by anyone.
drop table if exists public."user";
