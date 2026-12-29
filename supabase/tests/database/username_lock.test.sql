begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000901', 'authenticated', 'authenticated', 'userlock1@example.invalid', '', now(), '{"display_name":"Lock One"}', now(), now()),
  ('00000000-0000-0000-0000-000000000902', 'authenticated', 'authenticated', 'userlock2@example.invalid', '', now(), '{"display_name":"Lock Two"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000901', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000901","role":"authenticated"}', true);

select lives_ok(
  $$update public.profiles set username = 'sumit_lock' where id = '00000000-0000-0000-0000-000000000901'$$,
  'user can set username once when null'
);

select throws_ok(
  $$update public.profiles set username = 'sumit_other' where id = '00000000-0000-0000-0000-000000000901'$$,
  '23514',
  'Username cannot be changed once set.',
  'user cannot change username once set'
);

select throws_ok(
  $$update public.profiles set username = null where id = '00000000-0000-0000-0000-000000000901'$$,
  '23514',
  'Username cannot be changed once set.',
  'user cannot clear username once set'
);

select lives_ok(
  $$update public.profiles set city = 'Mumbai' where id = '00000000-0000-0000-0000-000000000901'$$,
  'user can still update other profile fields after username is locked'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000902', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000902","role":"authenticated"}', true);

select throws_ok(
  $$update public.profiles set username = 'Sumit_Lock' where id = '00000000-0000-0000-0000-000000000902'$$,
  '23505',
  null,
  'another user cannot claim an existing username (case-insensitive)'
);

select * from finish();
rollback;
