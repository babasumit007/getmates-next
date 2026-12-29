begin;

create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000601', 'authenticated', 'authenticated', 'p2-host@example.invalid', '', now(), '{"display_name":"P2 Host"}', now(), now()),
  ('00000000-0000-0000-0000-000000000602', 'authenticated', 'authenticated', 'p2-guest@example.invalid', '', now(), '{"display_name":"P2 Guest"}', now(), now());

insert into public.activities (
  id, created_by, title, category, starts_at, visibility, status, max_participants
)
values
  ('00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000601', 'Rating activity', 'Games', now() + interval '1 day', 'public', 'published', 5),
  ('00000000-0000-0000-0000-000000000702', '00000000-0000-0000-0000-000000000601', 'Merge source', 'Games', now() + interval '2 days', 'public', 'published', 5),
  ('00000000-0000-0000-0000-000000000703', '00000000-0000-0000-0000-000000000601', 'Merge target', 'Games', now() + interval '2 days', 'public', 'published', 5);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000602', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000602","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.activity_members (activity_id) values ('00000000-0000-0000-0000-000000000701')$$,
  'guest joins rating activity'
);
select lives_ok(
  $$insert into public.activity_members (activity_id) values ('00000000-0000-0000-0000-000000000702')$$,
  'guest joins merge source activity'
);

-- Host marks both attended and completes activity 701
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000601', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000601","role":"authenticated"}', true);

select lives_ok(
  $$select public.mark_attendance('00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000601', 'attended')$$,
  'host marks self attended'
);
select lives_ok(
  $$select public.mark_attendance('00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000602', 'attended')$$,
  'host marks guest attended'
);
select lives_ok(
  $$update public.activities set status = 'completed' where id = '00000000-0000-0000-0000-000000000701'$$,
  'host completes rating activity'
);
select lives_ok(
  $$insert into public.ratings (activity_id, ratee_id, score, comment) values ('00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000602', 5, 'Awesome!')$$,
  'attended host can rate attended guest on completed activity'
);
select is(
  (select rating_count from public.get_member_reputation('00000000-0000-0000-0000-000000000602')),
  1::bigint,
  'reputation aggregates rating count'
);

-- Host merges 702 into 703
select lives_ok(
  $$select public.merge_activities('00000000-0000-0000-0000-000000000702', '00000000-0000-0000-0000-000000000703')$$,
  'host merges source activity into target'
);
select is(
  (select count(*) from public.activity_members where activity_id = '00000000-0000-0000-0000-000000000703' and user_id = '00000000-0000-0000-0000-000000000602'),
  1::bigint,
  'guest moved to target activity after merge'
);

select * from finish();
rollback;
