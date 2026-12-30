-- The first-run walkthrough and the one-time feature guides, remembered per person. Adding tour_state with 'offered' and
-- only then changing the default leaves every existing account 'offered' (it is asked) and makes every later one
-- 'pending' (it starts by itself). The existing profiles_update policy already lets a person change their own row, so
-- no new policy is needed.
alter table public.profiles
  add column tour_state text not null default 'offered' check (tour_state in ('pending','offered','done')),
  add column guides_seen text[] not null default '{}';
alter table public.profiles alter column tour_state set default 'pending';
