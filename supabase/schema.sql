-- A.X.I.S. waitlist
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.waitlist (
  id          bigint generated always as identity primary key,
  email       text        not null,
  source      text        not null default 'web',
  created_at  timestamptz not null default now(),
  constraint waitlist_email_unique unique (email),
  constraint waitlist_email_format check (
    char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
);

-- Lock the table down. With RLS on and no policies, the browser (anon key)
-- cannot read, insert, update or delete rows directly. Nobody can scrape the list.
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;

-- The only door in: a SECURITY DEFINER function that validates, normalises and
-- inserts. It answers identically for new and existing emails, so the endpoint
-- cannot be used to check who is already on the list.
create or replace function public.join_waitlist(p_email text, p_source text default 'web')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(v_email) > 254 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  insert into public.waitlist (email, source)
  values (v_email, left(coalesce(nullif(btrim(p_source), ''), 'web'), 32))
  on conflict (email) do nothing;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.join_waitlist(text, text) from public;
grant execute on function public.join_waitlist(text, text) to anon, authenticated;

-- Reading the list (you, in the dashboard / with the service role):
--   select email, source, created_at from public.waitlist order by created_at;
