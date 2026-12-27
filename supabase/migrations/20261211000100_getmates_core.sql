create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  display_name text not null,
  bio text,
  avatar_url text,
  city text,
  country_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or username ~ '^[a-zA-Z0-9_]{3,30}$'
  ),
  constraint profiles_display_name_length check (
    char_length(btrim(display_name)) between 1 and 80
  ),
  constraint profiles_bio_length check (bio is null or char_length(bio) <= 500),
  constraint profiles_country_code_format check (
    country_code is null or country_code ~ '^[A-Z]{2}$'
  )
);

create unique index profiles_username_lower_idx
  on public.profiles (lower(username))
  where username is not null;

create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  category text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'UTC',
  location_name text,
  city text,
  visibility text not null default 'public'
    check (visibility in ('public', 'invite_only')),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'cancelled', 'completed')),
  max_participants integer
    check (max_participants is null or max_participants between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activities_title_length check (
    char_length(btrim(title)) between 1 and 120
  ),
  constraint activities_description_length check (
    description is null or char_length(description) <= 5000
  ),
  constraint activities_category_length check (
    char_length(btrim(category)) between 1 and 80
  ),
  constraint activities_end_after_start check (ends_at is null or ends_at > starts_at)
);

create table public.activity_members (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  role text not null default 'participant'
    check (role in ('organizer', 'participant')),
  status text not null default 'accepted'
    check (status in ('accepted', 'left')),
  joined_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);

create table public.activity_invitations (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  inviter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_invitations_not_self check (inviter_id <> invitee_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  activity_id uuid references public.activities (id) on delete cascade,
  invitation_id uuid references public.activity_invitations (id) on delete cascade,
  kind text not null check (kind in ('activity_invitation')),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_invitation_required check (
    kind <> 'activity_invitation' or invitation_id is not null
  )
);

create index activities_public_discovery_idx
  on public.activities (city, category, starts_at)
  where status = 'published' and visibility = 'public';
create index activities_creator_idx on public.activities (created_by, created_at desc);
create index activity_members_user_idx
  on public.activity_members (user_id, status, joined_at desc);
create index activity_invitations_invitee_idx
  on public.activity_invitations (invitee_id, status, created_at desc);
create unique index activity_invitations_active_invitee_idx
  on public.activity_invitations (activity_id, invitee_id)
  where status in ('pending', 'accepted');
create index activity_invitations_inviter_idx
  on public.activity_invitations (inviter_id, created_at desc);
create index notifications_recipient_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger activities_set_updated_at
before update on public.activities
for each row execute function public.set_updated_at();

create trigger activity_invitations_set_updated_at
before update on public.activity_invitations
for each row execute function public.set_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text;
begin
  profile_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'New member'
    ),
    80
  );

  insert into public.profiles (id, display_name)
  values (new.id, profile_name);

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

create or replace function public.is_activity_host(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities
    where id = p_activity_id
      and (created_by = (select auth.uid()) or public.is_admin())
  );
$$;

create or replace function public.can_view_activity(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities as activity
    where activity.id = p_activity_id
      and (
        (activity.status = 'published' and activity.visibility = 'public')
        or activity.created_by = (select auth.uid())
        or public.is_admin()
        or exists (
          select 1
          from public.activity_members as member
          where member.activity_id = activity.id
            and member.user_id = (select auth.uid())
            and member.status = 'accepted'
        )
        or exists (
          select 1
          from public.activity_invitations as invitation
          where invitation.activity_id = activity.id
            and invitation.invitee_id = (select auth.uid())
            and invitation.status = 'pending'
        )
      )
  );
$$;

create or replace function public.can_join_public_activity(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities
    where id = p_activity_id
      and status = 'published'
      and visibility = 'public'
      and created_by <> (select auth.uid())
  );
$$;

create or replace function public.add_activity_creator_as_organizer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity_members (activity_id, user_id, role, status)
  values (new.id, new.created_by, 'organizer', 'accepted');
  return new;
end;
$$;

create trigger on_activity_created
after insert on public.activities
for each row execute function public.add_activity_creator_as_organizer();

create or replace function public.enforce_activity_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  activity_status text;
  participant_limit integer;
  accepted_count integer;
begin
  if new.role <> 'participant' or new.status <> 'accepted' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'accepted' then
      return new;
    end if;
  end if;

  select status, max_participants
  into activity_status, participant_limit
  from public.activities
  where id = new.activity_id
  for update;

  if activity_status <> 'published' then
    raise exception 'activity_not_accepting_members'
      using errcode = '23514';
  end if;

  if participant_limit is null then
    return new;
  end if;

  select count(*)
  into accepted_count
  from public.activity_members
  where activity_id = new.activity_id
    and role = 'participant'
    and status = 'accepted';

  if accepted_count >= participant_limit then
    raise exception 'activity_capacity_reached'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger enforce_activity_member_capacity
before insert or update of status on public.activity_members
for each row execute function public.enforce_activity_capacity();

create or replace function public.add_member_for_accepted_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted' and old.status is distinct from new.status then
    insert into public.activity_members (activity_id, user_id, role, status)
    values (new.activity_id, new.invitee_id, 'participant', 'accepted')
    on conflict (activity_id, user_id)
    do update set status = 'accepted';
  end if;
  return new;
end;
$$;

create trigger on_activity_invitation_accepted
after update of status on public.activity_invitations
for each row execute function public.add_member_for_accepted_invitation();

create or replace function public.notify_activity_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (
    recipient_id,
    actor_id,
    activity_id,
    invitation_id,
    kind
  )
  values (
    new.invitee_id,
    new.inviter_id,
    new.activity_id,
    new.id,
    'activity_invitation'
  );
  return new;
end;
$$;

create trigger on_activity_invitation_created
after insert on public.activity_invitations
for each row execute function public.notify_activity_invitation();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.activities enable row level security;
alter table public.activity_members enable row level security;
alter table public.activity_invitations enable row level security;
alter table public.notifications enable row level security;

create policy "Profiles are visible to signed-in users"
on public.profiles for select to authenticated
using ((select auth.uid()) is not null);

create policy "Users update only their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()) or (select public.is_admin()))
with check (id = (select auth.uid()) or (select public.is_admin()));

create policy "Activities are visible to authorized users"
on public.activities for select to authenticated
using ((select public.can_view_activity(id)));

create policy "Users create activities for themselves"
on public.activities for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'draft'
);

create policy "Hosts update their activities"
on public.activities for update to authenticated
using (created_by = (select auth.uid()) or (select public.is_admin()))
with check (created_by = (select auth.uid()) or (select public.is_admin()));

create policy "Activity members are visible to related users"
on public.activity_members for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.is_activity_host(activity_id))
  or (
    status = 'accepted'
    and (select public.can_view_activity(activity_id))
  )
);

create policy "Users join public activities as participants"
on public.activity_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'participant'
  and status = 'accepted'
  and (select public.can_join_public_activity(activity_id))
);

create policy "Users leave or hosts manage activity members"
on public.activity_members for update to authenticated
using (
  user_id = (select auth.uid())
  or (select public.is_activity_host(activity_id))
)
with check (
  (user_id = (select auth.uid()) and status in ('accepted', 'left'))
  or (
    (select public.is_activity_host(activity_id))
    and status in ('accepted', 'left')
  )
);

create policy "Invitation participants can read invitations"
on public.activity_invitations for select to authenticated
using (
  inviter_id = (select auth.uid())
  or invitee_id = (select auth.uid())
  or (select public.is_admin())
);

create policy "Hosts invite other users"
on public.activity_invitations for insert to authenticated
with check (
  inviter_id = (select auth.uid())
  and invitee_id <> (select auth.uid())
  and status = 'pending'
  and (select public.is_activity_host(activity_id))
);

create policy "Invitees respond and hosts cancel invitations"
on public.activity_invitations for update to authenticated
using (
  (invitee_id = (select auth.uid()) and status = 'pending')
  or (inviter_id = (select auth.uid()) and status = 'pending')
)
with check (
  (
    invitee_id = (select auth.uid())
    and status in ('accepted', 'declined')
  )
  or (
    inviter_id = (select auth.uid())
    and status = 'cancelled'
  )
);

create policy "Users read their own notifications"
on public.notifications for select to authenticated
using (recipient_id = (select auth.uid()) or (select public.is_admin()));

create policy "Users mark their own notifications as read"
on public.notifications for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));

revoke all on public.profiles,
  public.user_roles,
  public.activities,
  public.activity_members,
  public.activity_invitations,
  public.notifications
from anon, authenticated;

grant all on public.profiles,
  public.user_roles,
  public.activities,
  public.activity_members,
  public.activity_invitations,
  public.notifications
to service_role;

grant select on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_url, city, country_code)
  on public.profiles to authenticated;

grant select on public.activities to authenticated;
grant insert (title, description, category, starts_at, ends_at, timezone,
  location_name, city, visibility, max_participants)
  on public.activities to authenticated;
grant update (title, description, category, starts_at, ends_at, timezone,
  location_name, city, visibility, status, max_participants)
  on public.activities to authenticated;

grant select on public.activity_members to authenticated;
grant insert (activity_id) on public.activity_members to authenticated;
grant update (status) on public.activity_members to authenticated;

grant select on public.activity_invitations to authenticated;
grant insert (activity_id, invitee_id) on public.activity_invitations to authenticated;
grant update (status) on public.activity_invitations to authenticated;

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
revoke all on function public.add_activity_creator_as_organizer() from public, anon, authenticated;
revoke all on function public.enforce_activity_capacity() from public, anon, authenticated;
revoke all on function public.add_member_for_accepted_invitation() from public, anon, authenticated;
revoke all on function public.notify_activity_invitation() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_activity_host(uuid) from public, anon;
revoke all on function public.can_view_activity(uuid) from public, anon;
revoke all on function public.can_join_public_activity(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_activity_host(uuid) to authenticated;
grant execute on function public.can_view_activity(uuid) to authenticated;
grant execute on function public.can_join_public_activity(uuid) to authenticated;
