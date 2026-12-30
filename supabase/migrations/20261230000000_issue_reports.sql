-- "Report an issue" (Settings > Report an issue). The GitHub repo is public, so an issue carries no name, email or id:
-- this table is the only place a report is tied to a person. It also counts the daily cap.
--
-- RLS is on with no policies and the API roles have no grants: only the service role reads or writes it, so nobody can
-- delete their rows to dodge the cap.

create table public.issue_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  issue_number integer,
  created_at timestamptz not null default now()
);

create index issue_reports_user_created_idx on public.issue_reports (user_id, created_at);

alter table public.issue_reports enable row level security;

revoke all on public.issue_reports from anon, authenticated;
