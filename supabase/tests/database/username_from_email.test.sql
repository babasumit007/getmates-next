begin;

create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000951', 'authenticated', 'authenticated', 'emailabc@gmail.com', '', now(), '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000952', 'authenticated', 'authenticated', 'emailabc@yahoo.com', '', now(), '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000953', 'authenticated', 'authenticated', 'a@example.invalid', '', now(), '{}', now(), now());

select is(
  (select username from public.profiles where id = '00000000-0000-0000-0000-000000000951'),
  'emailabc',
  'new user username is populated from email prefix'
);

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-000000000951'),
  null,
  'new user display_name is left null when not explicitly provided'
);

select is(
  (select username from public.profiles where id = '00000000-0000-0000-0000-000000000952'),
  'emailabc_2',
  'duplicate email prefix gets a unique numeric suffix'
);

select ok(
  (select username ~ '^[a-zA-Z0-9_]{3,30}$' from public.profiles where id = '00000000-0000-0000-0000-000000000953'),
  'short email prefix is normalized to a valid username'
);

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-000000000953'),
  null,
  'short prefix user also has null display_name'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000951', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000951","role":"authenticated"}', true);

select lives_ok(
  $$update public.profiles set display_name = 'Email ABC' where id = '00000000-0000-0000-0000-000000000951'$$,
  'user can fill in display_name later while username stays populated'
);

select * from finish();
rollback;
