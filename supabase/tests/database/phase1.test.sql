begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000401', 'authenticated', 'authenticated', 'p1-host@example.invalid', '', now(), '{"display_name":"P1 Host"}', now(), now()),
  ('00000000-0000-0000-0000-000000000402', 'authenticated', 'authenticated', 'p1-member@example.invalid', '', now(), '{"display_name":"P1 Member"}', now(), now()),
  ('00000000-0000-0000-0000-000000000403', 'authenticated', 'authenticated', 'p1-blocked@example.invalid', '', now(), '{"display_name":"P1 Blocked"}', now(), now()),
  ('00000000-0000-0000-0000-000000000404', 'authenticated', 'authenticated', 'p1-admin@example.invalid', '', now(), '{"display_name":"P1 Admin"}', now(), now());

insert into public.user_roles (user_id, role)
values ('00000000-0000-0000-0000-000000000404', 'admin');

insert into public.activities (
  id, created_by, title, category, starts_at, visibility, status, max_participants
)
values
  ('00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000401', 'Chat activity', 'Games', now() + interval '1 day', 'public', 'published', 5),
  ('00000000-0000-0000-0000-000000000502', '00000000-0000-0000-0000-000000000401', 'Private request activity', 'Games', now() + interval '2 days', 'invite_only', 'published', 5);

select is(
  (select count(*) from public.categories where is_active = true),
  10::bigint,
  'ten default categories are seeded'
);

-- Host creates a group and updates it
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000401', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000401","role":"authenticated"}', true);

select lives_ok(
  $$select public.create_group('Phase1 Crew', 'Initial desc')$$,
  'host can create a group'
);

select lives_ok(
  $$
    select public.update_group(
      (select id from public.groups where name = 'Phase1 Crew' limit 1),
      'Phase1 Squad',
      'Updated description'
    )
  $$,
  'group admin can edit group'
);

-- Host blocks user 403
select lives_ok(
  $$insert into public.blocks (blocked_user_id) values ('00000000-0000-0000-0000-000000000403')$$,
  'user can block another user'
);

-- User 403 cannot see blocked hosts activity
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000403', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000403","role":"authenticated"}', true);

select is(
  (select count(*) from public.activities where id = '00000000-0000-0000-0000-000000000501'),
  0::bigint,
  'blocked user cannot view blocker activity'
);

-- Member 402 joins public activity, posts message, requests private activity, reports host
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000402', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000402","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.activity_members (activity_id) values ('00000000-0000-0000-0000-000000000501')$$,
  'member joins public chat activity'
);

select lives_ok(
  $$insert into public.activity_messages (activity_id, content) values ('00000000-0000-0000-0000-000000000501', 'Hello squad!')$$,
  'accepted member can post discussion message'
);

select lives_ok(
  $$insert into public.activity_join_requests (activity_id, message) values ('00000000-0000-0000-0000-000000000502', 'Count me in!')$$,
  'member can request to join private activity'
);

select lives_ok(
  $$insert into public.reports (target_type, target_id, reason, details) values ('user', '00000000-0000-0000-0000-000000000401', 'SPAM', 'Test report')$$,
  'member can submit a report'
);

-- Host completes chat activity -> clears messages and blocks reopening
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000401', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000401","role":"authenticated"}', true);

select lives_ok(
  $$update public.activities set status = 'completed' where id = '00000000-0000-0000-0000-000000000501'$$,
  'host can mark activity completed'
);

select is(
  (select count(*) from public.activity_messages where activity_id = '00000000-0000-0000-0000-000000000501'),
  0::bigint,
  'completing activity clears discussion messages'
);

select throws_ok(
  $$update public.activities set status = 'published' where id = '00000000-0000-0000-0000-000000000501'$$,
  '23514',
  null,
  'terminal completed activity cannot be reopened'
);

select * from finish();
rollback;
