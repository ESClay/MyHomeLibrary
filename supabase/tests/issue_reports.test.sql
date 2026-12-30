-- issue_reports is service-role only. Run with `npx supabase test db` against a local stack. All rolled back.
begin;
select plan(4);

insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'alice-reports@example.com');
insert into public.issue_reports (user_id) values ('a0000000-0000-0000-0000-0000000000b1');

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok($$select * from public.issue_reports$$, '42501', null, 'a signed-in user cannot read reports');
select throws_ok($$insert into public.issue_reports (user_id) values ('a0000000-0000-0000-0000-0000000000b1')$$, '42501', null, 'nor add one');
select throws_ok($$delete from public.issue_reports$$, '42501', null, 'nor delete their own to dodge the cap');
select throws_ok($$update public.issue_reports set created_at = now() - interval '2 days'$$, '42501', null, 'nor backdate it');

select * from finish();
rollback;
