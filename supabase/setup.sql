-- WorshipDesk cloud backup. Lives in the "Let's Go" Supabase project, prefixed worshipdesk_.
-- Safe to run again. Keep-alive uses that project's ping() function.
create table if not exists public.worshipdesk_backups (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 3000000),
  updated_at timestamptz not null default now()
);
create table if not exists public.worshipdesk_backup_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  saved_at timestamptz not null
);
create index if not exists worshipdesk_backup_history_user on public.worshipdesk_backup_history (user_id, id desc);

alter table public.worshipdesk_backups enable row level security;
alter table public.worshipdesk_backup_history enable row level security;
revoke all on public.worshipdesk_backups, public.worshipdesk_backup_history from anon, authenticated;
grant select, insert, update on public.worshipdesk_backups to authenticated;
grant select on public.worshipdesk_backup_history to authenticated;

drop policy if exists worshipdesk_own on public.worshipdesk_backups;
create policy worshipdesk_own on public.worshipdesk_backups for all to authenticated
  using (user_id = (select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous')::boolean, false) = false)
  with check (user_id = (select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous')::boolean, false) = false);
drop policy if exists worshipdesk_hist_own on public.worshipdesk_backup_history;
create policy worshipdesk_hist_own on public.worshipdesk_backup_history for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.worshipdesk_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into worshipdesk_backup_history (user_id, data, saved_at) values (old.user_id, old.data, old.updated_at);
  delete from worshipdesk_backup_history where user_id = old.user_id and id not in
    (select id from worshipdesk_backup_history where user_id = old.user_id order by id desc limit 20);
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke execute on function public.worshipdesk_keep_history() from public, anon, authenticated;
drop trigger if exists worshipdesk_history on public.worshipdesk_backups;
create trigger worshipdesk_history before update on public.worshipdesk_backups
  for each row execute function public.worshipdesk_keep_history();

-- Team link: the planner publishes; members read one share with its secret code, without signing in.
create table if not exists public.worshipdesk_shares (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Za-z0-9_-]{20,40}$'),
  data jsonb not null check (pg_column_size(data) < 1000000),
  updated_at timestamptz not null default now()
);
alter table public.worshipdesk_shares enable row level security;
revoke all on public.worshipdesk_shares from anon, authenticated;
grant select, insert, update, delete on public.worshipdesk_shares to authenticated;
drop policy if exists worshipdesk_share_own on public.worshipdesk_shares;
create policy worshipdesk_share_own on public.worshipdesk_shares for all to authenticated
  using (user_id = (select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous')::boolean, false) = false)
  with check (user_id = (select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous')::boolean, false) = false);
create or replace function public.worshipdesk_team(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('data', data, 'updated_at', updated_at) from worshipdesk_shares where code = p_code;
$$;
revoke execute on function public.worshipdesk_team(text) from public;
grant execute on function public.worshipdesk_team(text) to anon, authenticated;
