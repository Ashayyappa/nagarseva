-- NagarSeva database schema for Supabase (PostgreSQL)
-- Run this once in Supabase → SQL Editor → New query → Run.

create table if not exists public.reports (
  id           text primary key check (id ~ '^CIV-[A-Z0-9]{4,8}$'),
  title        text not null check (char_length(title) <= 80),
  category     text not null check (category in ('Pothole / road damage','Garbage / waste','Broken streetlight','Water leak / pipeline','Drainage / sewage','Fallen tree','Encroachment','Other')),
  priority     text not null check (priority in ('Critical','High','Medium','Low')),
  department   text not null,
  summary      text check (char_length(summary) <= 300),
  reason       text check (char_length(reason) <= 220),
  confidence   real check (confidence between 0 and 1),
  ai_priority  text,
  ai_source    text,                       -- 'ai' or 'rules'
  description  text check (char_length(description) <= 600),
  landmark     text check (char_length(landmark) <= 120),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  area         text,
  photo        text check (photo = '' or (photo like 'data:image/jpeg;base64,%' and char_length(photo) < 400000)),
  created_at   timestamptz not null default now()
);

create table if not exists public.status_updates (
  id         bigint generated always as identity primary key,
  report_id  text not null references public.reports(id) on delete cascade,
  status     text not null check (status in ('Reported','Verified','Assigned','In progress','Resolved','Rejected')),
  dept       text,
  note       text check (char_length(note) <= 140),
  officer    uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.votes (
  report_id  text not null references public.reports(id) on delete cascade,
  voter      text not null check (char_length(voter) <= 64),
  created_at timestamptz not null default now(),
  primary key (report_id, voter)
);

-- Officers: Supabase Auth users who may change status.
create table if not exists public.officers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name    text
);

create index if not exists status_updates_report_idx on public.status_updates(report_id, created_at);

-- ---------- Row-level security ----------
alter table public.reports        enable row level security;
alter table public.status_updates enable row level security;
alter table public.votes          enable row level security;
alter table public.officers       enable row level security;

-- Everyone can read reports, status history and confirmations (public transparency).
drop policy if exists "read reports" on public.reports;
create policy "read reports" on public.reports for select to anon, authenticated using (true);
drop policy if exists "read updates" on public.status_updates;
create policy "read updates" on public.status_updates for select to anon, authenticated using (true);
drop policy if exists "read votes" on public.votes;
create policy "read votes" on public.votes for select to anon, authenticated using (true);

-- Citizens (no login needed) can file reports and confirm issues. No updates or deletes.
drop policy if exists "file reports" on public.reports;
create policy "file reports" on public.reports for insert to anon, authenticated with check (true);
drop policy if exists "confirm issues" on public.votes;
create policy "confirm issues" on public.votes for insert to anon, authenticated with check (true);

-- Only registered officers can add status updates.
drop policy if exists "officers update status" on public.status_updates;
create policy "officers update status" on public.status_updates for insert to authenticated
  with check (exists (select 1 from public.officers o where o.user_id = auth.uid()));

-- A signed-in user can see whether they are an officer.
drop policy if exists "see own officer row" on public.officers;
create policy "see own officer row" on public.officers for select to authenticated using (user_id = auth.uid());

-- ---------- Realtime (live map and dashboard) ----------
do $$
begin
  begin alter publication supabase_realtime add table public.reports;        exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.status_updates; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.votes;          exception when duplicate_object then null; end;
end $$;
