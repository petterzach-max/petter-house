-- Petter House: Supabase schema. Run once in the SQL editor; safe to re-run.
-- One shared house account. Every row is a small JSON document in "items", so the app can grow
-- without schema changes. RLS: only allow-listed accounts can read or write; everyone else gets nothing.

create table if not exists items (
  id uuid primary key,                       -- made on the phone, so saves work offline without duplicates
  kind text not null check (length(kind) between 1 and 40),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,    -- soft delete, so a slip can be undone
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_updated_idx on items (updated_at, id);

-- The server's clock decides the order of changes, not the phones' clocks.
create or replace function touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists items_touch on items;
create trigger items_touch before insert or update on items for each row execute function touch_updated_at();

create table if not exists worker_runs (
  id bigserial primary key, ran_at timestamptz not null default now(), message text
);

create table if not exists house_members (email text primary key);
alter table house_members enable row level security;   -- no policies: invisible to the app
alter table worker_runs enable row level security;     -- no policies: only the backup job uses it
alter table items enable row level security;

create or replace function is_house_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from house_members where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

drop policy if exists house_rw on items;
create policy house_rw on items for all to authenticated using (is_house_member()) with check (is_house_member());

grant usage on schema public to authenticated, service_role;
grant select, insert, update on items to authenticated;
grant select, insert, update, delete on items, worker_runs, house_members to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function is_house_member() to authenticated, service_role;
revoke all on items, worker_runs, house_members from anon;
revoke all on worker_runs, house_members from authenticated;

insert into storage.buckets (id, name, public) values ('house-private', 'house-private', false) on conflict (id) do nothing;
drop policy if exists house_photos_rw on storage.objects;
create policy house_photos_rw on storage.objects for all to authenticated
  using (bucket_id = 'house-private' and is_house_member()) with check (bucket_id = 'house-private' and is_house_member());

insert into house_members (email) values ('petterhouse@example.com') on conflict do nothing;
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;
