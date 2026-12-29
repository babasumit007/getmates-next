begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000801', 'authenticated', 'authenticated', 'owner1@example.invalid', '', now(), '{"display_name":"Owner One"}', now(), now()),
  ('00000000-0000-0000-0000-000000000802', 'authenticated', 'authenticated', 'member2@example.invalid', '', now(), '{"display_name":"Member Two"}', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000801', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000801","role":"authenticated"}', true);

select lives_ok(
  $$select public.create_group('Owner Guard Group', 'Testing admin leave rule')$$,
  'owner creates group'
);

reset role;
insert into public.group_members (group_id, user_id, role, status)
select id, '00000000-0000-0000-0000-000000000802', 'member', 'active'
from public.groups where name = 'Owner Guard Group';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000801', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000801","role":"authenticated"}', true);

select throws_ok(
  $$select public.leave_group((select id from public.groups where name = 'Owner Guard Group' limit 1))$$,
  '23514',
  null,
  'last admin cannot leave without transferring ownership or deleting group'
);

select lives_ok(
  $$
    select public.transfer_group_admin_and_leave(
      (select id from public.groups where name = 'Owner Guard Group' limit 1),
      '00000000-0000-0000-0000-000000000802'
    )
  $$,
  'last admin can transfer ownership and leave'
);

select is(
  (
    select role from public.group_members
    where group_id = (select id from public.groups where name = 'Owner Guard Group' limit 1)
      and user_id = '00000000-0000-0000-0000-000000000802'
  ),
  'admin',
  'new member is promoted to admin'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000802', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000802","role":"authenticated"}', true);

select lives_ok(
  $$select public.delete_group((select id from public.groups where name = 'Owner Guard Group' limit 1))$$,
  'new admin can delete the group'
);

select * from finish();
rollback;
