-- One row for each email the site sends, so nobody gets the same one twice.
-- Holds no addresses. Only the site's server can see it.

create table if not exists public.email_sends (
  key text primary key,
  email text not null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed', 'skipped')),
  message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.email_sends enable row level security;
revoke all on table public.email_sends from public, anon, authenticated;
grant select, insert, update, delete on table public.email_sends to service_role;
