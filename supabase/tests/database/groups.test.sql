begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000301',
    'authenticated',
    'authenticated',
    'group-creator@example.invalid',
    '',
    now(),
    '{"display_name":"Group creator"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000302',
    'authenticated',
    'authenticated',
    'group-member-2@example.invalid',
    '',
    now(),
    '{"display_name":"Group member 2"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000303',
    'authenticated',
    'authenticated',
    'group-member-3@example.invalid',
    '',
    now(),
    '{"display_name":"Group member 3"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000304',
    'authenticated',
    'authenticated',
    'group-member-4@example.invalid',
    '',
    now(),
    '{"display_name":"Group member 4"}',
    now(),
    now()
  );

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000301',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000301","role":"authenticated"}',
  true
);

select lives_ok(
  $$select public.create_group('Weekend hikers', 'Easy trails and coffee afterward.')$$,
  'authenticated user can create a group'
);
select is(
  (
    select count(*)
    from public.groups
    where name = 'Weekend hikers'
      and creator_id = auth.uid()
      and is_active = false
  ),
  1::bigint,
  'new group belongs to its creator and starts inactive'
);
reset role;
select is(
  (
    select count(*)
    from public.group_members as member
    join public.groups as created_group on created_group.id = member.group_id
    where created_group.name = 'Weekend hikers'
      and member.user_id = auth.uid()
      and member.role = 'admin'
      and member.status = 'active'
  ),
  1::bigint,
  'creator is added as an active group admin'
);
select lives_ok(
  $$
    insert into public.group_members (group_id, user_id)
    select created_group.id, member.id
    from public.groups as created_group
    cross join (
      values
        ('00000000-0000-0000-0000-000000000302'::uuid),
        ('00000000-0000-0000-0000-000000000303'::uuid),
        ('00000000-0000-0000-0000-000000000304'::uuid)
    ) as member(id)
    where created_group.name = 'Weekend hikers'
  $$,
  'additional active members can be added by trusted backend operations'
);
select is(
  (select is_active from public.groups where name = 'Weekend hikers'),
  true,
  'group activates when it reaches four active members'
);

set local role anon;
select throws_ok(
  $$select public.create_group('Anonymous group', null)$$,
  '42501',
  null,
  'anonymous users cannot call the group creation function'
);

reset role;
set local role authenticated;
select throws_ok(
  $$select public.create_group('   ', null)$$,
  '22023',
  null,
  'blank group names are rejected'
);
select throws_ok(
  $$select public.create_group(repeat('x', 101), null)$$,
  '22023',
  null,
  'group names longer than 100 characters are rejected'
);
select throws_ok(
  $$select public.create_group('Too many words', repeat('word ', 51))$$,
  '22023',
  null,
  'descriptions longer than 50 words are rejected'
);
select throws_ok(
  $$
    insert into public.groups (name, creator_id)
    values ('Direct insert', auth.uid())
  $$,
  '42501',
  null,
  'authenticated users cannot bypass the transactional creation function'
);
select lives_ok(
  $$select public.create_group('Fifty word description', repeat('word ', 50))$$,
  'descriptions of exactly 50 words are accepted'
);
select is(
  (
    select count(*)
    from public.groups
    where name = 'Fifty word description'
      and description = btrim(repeat('word ', 50))
  ),
  1::bigint,
  'accepted descriptions are stored trimmed'
);

select * from finish();
rollback;
