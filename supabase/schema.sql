-- Rat Race game - database structure (copied from the Cashflow 101 helper sheet, Dec 2026)

create table public.docs (
  room text not null check (room ~ '^[A-Z]{4}$'),
  coll text not null check (coll in ('room','players','req','log')),
  id text not null check (length(id) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 60000),
  t timestamptz not null default now(),
  primary key (room, coll, id)
);
create index docs_room_coll_t on public.docs (room, coll, t desc);

alter table public.docs enable row level security;
create policy "read docs" on public.docs for select to anon, authenticated using (true);
create policy "insert docs" on public.docs for insert to anon, authenticated with check (true);
create policy "update docs" on public.docs for update to anon, authenticated with check (true) using (true);

alter publication supabase_realtime add table public.docs;
