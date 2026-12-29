begin;

create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000971', 'authenticated', 'authenticated', 'gdlock@example.invalid', '', now(), '{}', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000971', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000971","role":"authenticated"}', true);

select lives_ok(
  $$update public.profiles set gender = 'male', date_of_birth = '1995-05-10' where id = '00000000-0000-0000-0000-000000000971'$$,
  'user can set gender and date_of_birth once when null'
);

select throws_ok(
  $$update public.profiles set gender = 'female' where id = '00000000-0000-0000-0000-000000000971'$$,
  '23514',
  'Gender cannot be changed once set.',
  'user cannot change gender once set'
);

select throws_ok(
  $$update public.profiles set gender = null where id = '00000000-0000-0000-0000-000000000971'$$,
  '23514',
  'Gender cannot be changed once set.',
  'user cannot clear gender once set'
);

select throws_ok(
  $$update public.profiles set date_of_birth = '1996-06-11' where id = '00000000-0000-0000-0000-000000000971'$$,
  '23514',
  'Date of birth cannot be changed once set.',
  'user cannot change date_of_birth once set'
);

select throws_ok(
  $$update public.profiles set date_of_birth = null where id = '00000000-0000-0000-0000-000000000971'$$,
  '23514',
  'Date of birth cannot be changed once set.',
  'user cannot clear date_of_birth once set'
);

select lives_ok(
  $$update public.profiles set city = 'Pune', display_name = 'Updated Name' where id = '00000000-0000-0000-0000-000000000971'$$,
  'user can still update display_name and other editable fields'
);

select * from finish();
rollback;
