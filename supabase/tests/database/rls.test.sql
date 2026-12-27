begin;

create extension if not exists pgtap with schema extensions;

select plan(16);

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
    '00000000-0000-0000-0000-000000000101',
    'authenticated',
    'authenticated',
    'host@example.invalid',
    '',
    now(),
    '{"display_name":"Host"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    'authenticated',
    'authenticated',
    'guest@example.invalid',
    '',
    now(),
    '{"display_name":"Guest"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000103',
    'authenticated',
    'authenticated',
    'stranger@example.invalid',
    '',
    now(),
    '{"display_name":"Stranger"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000104',
    'authenticated',
    'authenticated',
    'admin@example.invalid',
    '',
    now(),
    '{"display_name":"Admin"}',
    now(),
    now()
  );

insert into public.user_roles (user_id, role)
values ('00000000-0000-0000-0000-000000000104', 'admin');

insert into public.activities (
  id,
  created_by,
  title,
  category,
  starts_at,
  visibility,
  status,
  max_participants
)
values
  (
    '00000000-0000-0000-0000-000000000201',
    '00000000-0000-0000-0000-000000000101',
    'Public activity',
    'sports',
    now() + interval '1 day',
    'public',
    'published',
    1
  ),
  (
    '00000000-0000-0000-0000-000000000202',
    '00000000-0000-0000-0000-000000000101',
    'Private activity',
    'games',
    now() + interval '2 days',
    'invite_only',
    'published',
    5
  ),
  (
    '00000000-0000-0000-0000-000000000203',
    '00000000-0000-0000-0000-000000000101',
    'Draft activity',
    'outdoors',
    now() + interval '3 days',
    'public',
    'draft',
    5
  );

insert into public.activity_invitations (
  activity_id,
  inviter_id,
  invitee_id
)
values (
  '00000000-0000-0000-0000-000000000202',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102'
);

set local role anon;
select throws_ok(
  'select * from public.profiles',
  '42501',
  null,
  'anonymous users cannot read profiles'
);

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000102',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000102","role":"authenticated"}',
  true
);

select is(
  (select count(*) from public.activities),
  2::bigint,
  'guest sees public activity and the activity they were invited to'
);
select is(
  (select count(*) from public.activities where id = '00000000-0000-0000-0000-000000000203'),
  0::bigint,
  'guest cannot see another users draft activity'
);
select is(
  (
    with changed as (
      update public.profiles
      set display_name = 'Tampered'
      where id = '00000000-0000-0000-0000-000000000101'
      returning 1
    )
    select count(*) from changed
  ),
  0::bigint,
  'guest cannot update the hosts profile'
);
select is(
  (select count(*) from public.activity_invitations where invitee_id = auth.uid()),
  1::bigint,
  'invitee can read their own invitation'
);
select is(
  (
    with changed as (
      update public.activity_invitations
      set status = 'accepted'
      where activity_id = '00000000-0000-0000-0000-000000000202'
        and invitee_id = auth.uid()
      returning 1
    )
    select count(*) from changed
  ),
  1::bigint,
  'invitee can accept their pending invitation'
);
select is(
  (
    select count(*)
    from public.activity_members
    where activity_id = '00000000-0000-0000-0000-000000000202'
      and user_id = auth.uid()
      and status = 'accepted'
  ),
  1::bigint,
  'accepting an invitation creates an accepted membership'
);
select is(
  (select count(*) from public.activities where id = '00000000-0000-0000-0000-000000000202'),
  1::bigint,
  'accepted member can continue to view their private activity'
);
select is(
  (
    with joined as (
      insert into public.activity_members (activity_id)
      values ('00000000-0000-0000-0000-000000000201')
      returning 1
    )
    select count(*) from joined
  ),
  1::bigint,
  'signed-in users can join a public activity'
);
select throws_ok(
  'select * from public.user_roles',
  '42501',
  null,
  'authenticated users cannot read the private role table'
);

select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000103',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000103","role":"authenticated"}',
  true
);
select throws_ok(
  $query$
    insert into public.activity_members (activity_id)
    values ('00000000-0000-0000-0000-000000000201')
  $query$,
  '23514',
  null,
  'participant capacity is enforced when a public activity is full'
);
select is(
  (select count(*) from public.activity_invitations),
  0::bigint,
  'uninvited user cannot see another users invitation'
);

select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000101',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}',
  true
);
select is(
  (select count(*) from public.activities where id = '00000000-0000-0000-0000-000000000203'),
  1::bigint,
  'activity owner can view their own draft'
);
select lives_ok(
  $query$
    insert into public.activities (
      title, description, category, starts_at, timezone, visibility, max_participants
    )
    values (
      'Created draft activity',
      'The host can receive the inserted row.',
      'outdoors',
      now() + interval '1 day',
      'UTC',
      'public',
      5
    )
    returning id
  $query$,
  'activity creator can return their own draft immediately after insert'
);

select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000104',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000104","role":"authenticated"}',
  true
);
select ok(public.is_admin(), 'admin role is recognized by the security helper');
select is(
  (select count(*) from public.activities where status = 'draft'),
  1::bigint,
  'admin can inspect draft activities'
);

select * from finish();
rollback;
