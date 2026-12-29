-- Phase 1 migration:
-- Profiles onboarding fields, categories, blocks & reports,
-- activity extensions (min_participants, group_id, group_only, terminal guard),
-- activity join requests, activity discussion chat,
-- group editing/membership management/join requests/invitations/proposals,
-- expanded notifications.

-- ============================================================
-- 1. Profile onboarding & detail fields (F-08, F-09, F-10)
-- ============================================================
alter table public.profiles
  add column if not exists gender text
    check (gender is null or gender in ('male', 'female', 'non_binary', 'prefer_not_to_say')),
  add column if not exists date_of_birth date
    check (date_of_birth is null or date_of_birth < current_date),
  add column if not exists profession text
    check (profession is null or char_length(profession) <= 80),
  add column if not exists interests text[] not null default '{}',
  add column if not exists onboarding_completed_at timestamptz;

grant update (gender, date_of_birth, profession, interests, onboarding_completed_at)
  on public.profiles to authenticated;

-- ============================================================
-- 2. Seeded activity categories (F-14)
-- ============================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 80),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.categories (name, description, sort_order)
values
  ('Trekking & Hiking', 'Day hikes, sunrise treks, and mountain trails.', 1),
  ('Sports & Fitness', 'Cricket, badminton, running, gym, and court sports.', 2),
  ('Food & Cafe', 'Cafe hops, brunches, cooking nights, and food trails.', 3),
  ('Travel & Road Trips', 'Weekend getaways, bike rides, and road trips.', 4),
  ('Movies & Entertainment', 'Screenings, comedy nights, and live shows.', 5),
  ('Games', 'Board games, console nights, and arcade battles.', 6),
  ('Music & Events', 'Concerts, jam sessions, and nightlife.', 7),
  ('Learning & Workshops', 'Book clubs, talks, and skill-building workshops.', 8),
  ('Outdoor Activities', 'Camping, cycling, parks, and lakeside hangs.', 9),
  ('Other', 'Everything else worth doing together.', 10)
on conflict (name) do update
set description = excluded.description,
    sort_order = excluded.sort_order;

alter table public.categories enable row level security;

create policy "Categories are visible to signed-in users"
on public.categories for select to authenticated
using (is_active = true);

revoke all on public.categories from anon, authenticated;
grant select on public.categories to authenticated;
grant all on public.categories to service_role;

-- ============================================================
-- 3. Safety: Blocks & Reports (F-34, F-35)
-- ============================================================
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_not_self check (blocker_user_id <> blocked_user_id),
  constraint blocks_unique_pair unique (blocker_user_id, blocked_user_id)
);

create index if not exists blocks_blocked_user_idx on public.blocks (blocked_user_id);

alter table public.blocks enable row level security;

create policy "Users view their own blocks"
on public.blocks for select to authenticated
using (blocker_user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Users create their own blocks"
on public.blocks for insert to authenticated
with check (
  blocker_user_id = (select auth.uid())
  and blocked_user_id <> (select auth.uid())
);

create policy "Users delete their own blocks"
on public.blocks for delete to authenticated
using (blocker_user_id = (select auth.uid()));

revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocked_user_id) on public.blocks to authenticated;
grant all on public.blocks to service_role;

create or replace function public.is_blocked_between(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_a is not null
    and p_user_b is not null
    and exists (
      select 1
      from public.blocks
      where (blocker_user_id = p_user_a and blocked_user_id = p_user_b)
         or (blocker_user_id = p_user_b and blocked_user_id = p_user_a)
    );
$$;

create or replace function public.is_blocked_with_current_user(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_blocked_between((select auth.uid()), p_other_user_id);
$$;

revoke all on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;
revoke all on function public.is_blocked_with_current_user(uuid) from public, anon;
grant execute on function public.is_blocked_with_current_user(uuid) to authenticated;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('user', 'group', 'activity')),
  target_id uuid not null,
  reason text not null check (
    reason in (
      'SPAM',
      'HARASSMENT',
      'FAKE_PROFILE',
      'COMMERCIAL_PROMOTION',
      'INAPPROPRIATE_CONTENT',
      'SUSPICIOUS_SCAM',
      'OTHER'
    )
  ),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'pending'
    check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_not_self_user check (target_type <> 'user' or reporter_id <> target_id)
);

create index if not exists reports_status_created_idx on public.reports (status, created_at desc);

create trigger reports_set_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

alter table public.reports enable row level security;

create policy "Users view their own reports and admins view all"
on public.reports for select to authenticated
using (reporter_id = (select auth.uid()) or (select public.is_admin()));

create policy "Users submit reports for themselves"
on public.reports for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and status = 'pending'
  and (target_type <> 'user' or target_id <> (select auth.uid()))
);

create policy "Admins update report status"
on public.reports for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert (target_type, target_id, reason, details) on public.reports to authenticated;
grant update (status) on public.reports to authenticated;
grant all on public.reports to service_role;

-- ============================================================
-- 4. Group helpers, read/edit access, membership management (F-27, G-07)
-- ============================================================
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = p_group_id
      and user_id = (select auth.uid())
      and status = 'active'
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = p_group_id
      and user_id = (select auth.uid())
      and role = 'admin'
      and status = 'active'
  ) or public.is_admin();
$$;

revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.is_group_admin(uuid) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_admin(uuid) to authenticated;

-- Allow authenticated users to inspect group member roster (needed for members list & role badges)
grant select (user_id, role, joined_at) on public.group_members to authenticated;

create or replace function public.update_group(
  p_group_id uuid,
  p_name text,
  p_description text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  trimmed_name text := btrim(p_name);
  trimmed_description text := nullif(btrim(p_description), '');
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only an active group admin can edit this group.'
      using errcode = '42501';
  end if;

  if trimmed_name is null or char_length(trimmed_name) not between 1 and 100 then
    raise exception 'Group name is required and cannot exceed 100 characters.'
      using errcode = '22023';
  end if;

  if trimmed_description is not null
    and cardinality(regexp_split_to_array(trimmed_description, '[[:space:]]+')) > 50
  then
    raise exception 'Description cannot exceed 50 words.'
      using errcode = '22023';
  end if;

  update public.groups
  set name = trimmed_name,
      description = trimmed_description
  where id = p_group_id;
end;
$$;

create or replace function public.leave_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  update public.group_members
  set status = 'left'
  where group_id = p_group_id
    and user_id = current_user_id
    and status = 'active';
end;
$$;

create or replace function public.manage_group_member(
  p_group_id uuid,
  p_target_user_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only an active group admin can manage members.'
      using errcode = '42501';
  end if;

  if p_action = 'remove' then
    if p_target_user_id = auth.uid() then
      raise exception 'Use leave_group to leave the group yourself.' using errcode = '22023';
    end if;
    update public.group_members
    set status = 'removed'
    where group_id = p_group_id
      and user_id = p_target_user_id
      and status = 'active';
  elsif p_action = 'promote' then
    update public.group_members
    set role = 'admin'
    where group_id = p_group_id
      and user_id = p_target_user_id
      and status = 'active';
  elsif p_action = 'demote' then
    update public.group_members
    set role = 'member'
    where group_id = p_group_id
      and user_id = p_target_user_id
      and status = 'active';
  else
    raise exception 'Unsupported group member action.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.update_group(uuid, text, text) from public, anon, authenticated;
revoke all on function public.leave_group(uuid) from public, anon, authenticated;
revoke all on function public.manage_group_member(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.update_group(uuid, text, text) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.manage_group_member(uuid, uuid, text) to authenticated;

-- ============================================================
-- 5. Activity extensions: min_participants, group_id, group_only, terminal guard
-- ============================================================
alter table public.activities
  add column if not exists min_participants integer
    check (min_participants is null or min_participants between 1 and 10000),
  add column if not exists group_id uuid
    references public.groups (id) on delete set null;

alter table public.activities drop constraint if exists activities_visibility_check;
alter table public.activities
  add constraint activities_visibility_check
  check (visibility in ('public', 'invite_only', 'group_only'));

grant insert (min_participants, group_id) on public.activities to authenticated;
grant update (min_participants) on public.activities to authenticated;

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
        activity.created_by = (select auth.uid())
        or public.is_admin()
        or (
          not public.is_blocked_with_current_user(activity.created_by)
          and (
            (activity.status = 'published' and activity.visibility = 'public')
            or (
              activity.visibility = 'group_only'
              and activity.group_id is not null
              and public.is_group_member(activity.group_id)
            )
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
      and not public.is_blocked_with_current_user(created_by)
  );
$$;

create or replace function public.can_participate_in_activity(p_activity_id uuid)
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
        activity.created_by = (select auth.uid())
        or public.is_admin()
        or exists (
          select 1
          from public.activity_members as member
          where member.activity_id = activity.id
            and member.user_id = (select auth.uid())
            and member.status = 'accepted'
        )
      )
  );
$$;

revoke all on function public.can_participate_in_activity(uuid) from public, anon;
grant execute on function public.can_participate_in_activity(uuid) to authenticated;

-- Activity insert policy: allow group_only activities when user belongs to that group
drop policy if exists "Users create activities for themselves" on public.activities;
create policy "Users create activities for themselves"
on public.activities for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'draft'
  and (
    visibility <> 'group_only'
    or (group_id is not null and (select public.is_group_member(group_id)))
  )
);

-- ============================================================
-- 6. Activity Discussion Chat (F-25) & Terminal Status Guard (F-18)
-- ============================================================
create table if not exists public.activity_messages (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists activity_messages_activity_created_idx
  on public.activity_messages (activity_id, created_at asc);

alter table public.activity_messages enable row level security;

create policy "Participants read activity messages excluding blocked users"
on public.activity_messages for select to authenticated
using (
  (select public.can_participate_in_activity(activity_id))
  and not (select public.is_blocked_with_current_user(user_id))
);

create policy "Participants post messages to published activities"
on public.activity_messages for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select public.can_participate_in_activity(activity_id))
  and exists (
    select 1
    from public.activities
    where id = activity_id
      and status = 'published'
  )
);

revoke all on public.activity_messages from anon, authenticated;
grant select on public.activity_messages to authenticated;
grant insert (activity_id, content) on public.activity_messages to authenticated;
grant all on public.activity_messages to service_role;

create or replace function public.guard_activity_terminal_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status in ('cancelled', 'completed') and new.status is distinct from old.status then
    raise exception 'activity_status_is_terminal' using errcode = '23514';
  end if;

  if new.status in ('cancelled', 'completed') and old.status is distinct from new.status then
    delete from public.activity_messages where activity_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_activity_terminal_status on public.activities;
create trigger guard_activity_terminal_status
before update of status on public.activities
for each row execute function public.guard_activity_terminal_status();

revoke all on function public.guard_activity_terminal_status() from public, anon, authenticated;

-- ============================================================
-- 7. Activity Join Requests (F-22)
-- ============================================================
create table if not exists public.activity_join_requests (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message text check (message is null or char_length(message) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists activity_join_requests_pending_idx
  on public.activity_join_requests (activity_id, requester_id)
  where status = 'pending';

create trigger activity_join_requests_set_updated_at
before update on public.activity_join_requests
for each row execute function public.set_updated_at();

alter table public.activity_join_requests enable row level security;

create policy "Join request participants can read requests"
on public.activity_join_requests for select to authenticated
using (
  requester_id = (select auth.uid())
  or (select public.is_activity_host(activity_id))
);

create policy "Users request to join published activities"
on public.activity_join_requests for insert to authenticated
with check (
  requester_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1
    from public.activities as activity
    where activity.id = activity_id
      and activity.status = 'published'
      and activity.created_by <> (select auth.uid())
      and not public.is_blocked_with_current_user(activity.created_by)
      and (
        activity.visibility <> 'group_only'
        or (activity.group_id is not null and public.is_group_member(activity.group_id))
      )
  )
);

create policy "Hosts review and requesters cancel join requests"
on public.activity_join_requests for update to authenticated
using (
  status = 'pending'
  and (
    requester_id = (select auth.uid())
    or (select public.is_activity_host(activity_id))
  )
)
with check (
  (requester_id = (select auth.uid()) and status = 'cancelled')
  or ((select public.is_activity_host(activity_id)) and status in ('approved', 'rejected'))
);

revoke all on public.activity_join_requests from anon, authenticated;
grant select on public.activity_join_requests to authenticated;
grant insert (activity_id, message) on public.activity_join_requests to authenticated;
grant update (status) on public.activity_join_requests to authenticated;
grant all on public.activity_join_requests to service_role;

-- ============================================================
-- 8. Group Join Requests & Invitations (F-29)
-- ============================================================
create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists group_join_requests_pending_idx
  on public.group_join_requests (group_id, requester_id)
  where status = 'pending';

create trigger group_join_requests_set_updated_at
before update on public.group_join_requests
for each row execute function public.set_updated_at();

alter table public.group_join_requests enable row level security;

create policy "Group join request participants can read"
on public.group_join_requests for select to authenticated
using (
  requester_id = (select auth.uid())
  or (select public.is_group_admin(group_id))
);

create policy "Users request to join groups"
on public.group_join_requests for insert to authenticated
with check (
  requester_id = (select auth.uid())
  and status = 'pending'
  and not (select public.is_group_member(group_id))
);

create policy "Group admins review and requesters cancel"
on public.group_join_requests for update to authenticated
using (
  status = 'pending'
  and (
    requester_id = (select auth.uid())
    or (select public.is_group_admin(group_id))
  )
)
with check (
  (requester_id = (select auth.uid()) and status = 'cancelled')
  or ((select public.is_group_admin(group_id)) and status in ('approved', 'rejected'))
);

revoke all on public.group_join_requests from anon, authenticated;
grant select on public.group_join_requests to authenticated;
grant insert (group_id) on public.group_join_requests to authenticated;
grant update (status) on public.group_join_requests to authenticated;
grant all on public.group_join_requests to service_role;

create table if not exists public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  inviter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_invitations_not_self check (inviter_id <> invitee_id)
);

create unique index if not exists group_invitations_pending_idx
  on public.group_invitations (group_id, invitee_id)
  where status = 'pending';

create trigger group_invitations_set_updated_at
before update on public.group_invitations
for each row execute function public.set_updated_at();

alter table public.group_invitations enable row level security;

create policy "Group invitation participants and admins can read"
on public.group_invitations for select to authenticated
using (
  inviter_id = (select auth.uid())
  or invitee_id = (select auth.uid())
  or (select public.is_group_admin(group_id))
);

create policy "Active group members invite others"
on public.group_invitations for insert to authenticated
with check (
  inviter_id = (select auth.uid())
  and invitee_id <> (select auth.uid())
  and status = 'pending'
  and (select public.is_group_member(group_id))
  and not (select public.is_blocked_with_current_user(invitee_id))
);

create policy "Invitees respond and inviters or admins cancel group invites"
on public.group_invitations for update to authenticated
using (
  status = 'pending'
  and (
    invitee_id = (select auth.uid())
    or inviter_id = (select auth.uid())
    or (select public.is_group_admin(group_id))
  )
)
with check (
  (invitee_id = (select auth.uid()) and status in ('accepted', 'declined'))
  or ((inviter_id = (select auth.uid()) or (select public.is_group_admin(group_id))) and status = 'cancelled')
);

revoke all on public.group_invitations from anon, authenticated;
grant select on public.group_invitations to authenticated;
grant insert (group_id, invitee_id) on public.group_invitations to authenticated;
grant update (status) on public.group_invitations to authenticated;
grant all on public.group_invitations to service_role;

-- ============================================================
-- 9. Group Activity Proposals & Interest Voting (F-30)
-- ============================================================
create table if not exists public.activity_proposals (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  proposer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (description is null or char_length(description) <= 2000),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'UTC',
  location_name text,
  city text,
  min_participants integer not null default 2 check (min_participants between 1 and 10000),
  max_participants integer check (max_participants is null or max_participants between 1 and 10000),
  status text not null default 'open' check (status in ('open', 'approved', 'rejected', 'expired')),
  activity_id uuid unique references public.activities (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_proposals_end_after_start check (ends_at is null or ends_at > starts_at)
);

create trigger activity_proposals_set_updated_at
before update on public.activity_proposals
for each row execute function public.set_updated_at();

create table if not exists public.proposal_interests (
  proposal_id uuid not null references public.activity_proposals (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (proposal_id, user_id)
);

alter table public.activity_proposals enable row level security;
alter table public.proposal_interests enable row level security;

create policy "Group members read proposals"
on public.activity_proposals for select to authenticated
using ((select public.is_group_member(group_id)) or (select public.is_admin()));

create policy "Active group members create proposals"
on public.activity_proposals for insert to authenticated
with check (
  proposer_id = (select auth.uid())
  and status = 'open'
  and (select public.is_group_member(group_id))
);

create policy "Group admins reject open proposals"
on public.activity_proposals for update to authenticated
using (status = 'open' and (select public.is_group_admin(group_id)))
with check (status = 'rejected');

create policy "Group members view proposal interests"
on public.proposal_interests for select to authenticated
using (
  exists (
    select 1
    from public.activity_proposals as proposal
    where proposal.id = proposal_id
      and (public.is_group_member(proposal.group_id) or public.is_admin())
  )
);

create policy "Group members vote interest on open proposals"
on public.proposal_interests for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.activity_proposals as proposal
    where proposal.id = proposal_id
      and proposal.status = 'open'
      and public.is_group_member(proposal.group_id)
  )
);

create policy "Users remove their own proposal interest"
on public.proposal_interests for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on public.activity_proposals, public.proposal_interests from anon, authenticated;
grant select on public.activity_proposals, public.proposal_interests to authenticated;
grant insert (
  group_id, title, description, category, starts_at, ends_at,
  timezone, location_name, city, min_participants, max_participants
) on public.activity_proposals to authenticated;
grant update (status) on public.activity_proposals to authenticated;
grant insert (proposal_id) on public.proposal_interests to authenticated;
grant delete on public.proposal_interests to authenticated;
grant all on public.activity_proposals, public.proposal_interests to service_role;

create or replace function public.approve_activity_proposal(p_proposal_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_proposal public.activity_proposals%rowtype;
  v_interest_count integer;
  v_activity_id uuid;
begin
  select * into v_proposal
  from public.activity_proposals
  where id = p_proposal_id
  for update;

  if not found then
    raise exception 'Proposal not found.' using errcode = 'P0002';
  end if;

  if not public.is_group_admin(v_proposal.group_id) then
    raise exception 'Only an active group admin can approve proposals.' using errcode = '42501';
  end if;

  if v_proposal.status <> 'open' then
    raise exception 'Proposal is no longer open.' using errcode = '23514';
  end if;

  select count(*) into v_interest_count
  from public.proposal_interests
  where proposal_id = p_proposal_id;

  if v_interest_count < v_proposal.min_participants then
    raise exception 'Not enough interested members to approve this proposal.' using errcode = '23514';
  end if;

  insert into public.activities (
    created_by,
    group_id,
    title,
    description,
    category,
    starts_at,
    ends_at,
    timezone,
    location_name,
    city,
    visibility,
    status,
    max_participants,
    min_participants
  )
  values (
    v_proposal.proposer_id,
    v_proposal.group_id,
    v_proposal.title,
    v_proposal.description,
    v_proposal.category,
    v_proposal.starts_at,
    v_proposal.ends_at,
    v_proposal.timezone,
    v_proposal.location_name,
    v_proposal.city,
    'group_only',
    'published',
    v_proposal.max_participants,
    v_proposal.min_participants
  )
  returning id into v_activity_id;

  insert into public.activity_members (activity_id, user_id, role, status)
  select v_activity_id, interest.user_id, 'participant', 'accepted'
  from public.proposal_interests as interest
  where interest.proposal_id = p_proposal_id
    and interest.user_id <> v_proposal.proposer_id
  on conflict (activity_id, user_id) do nothing;

  update public.activity_proposals
  set status = 'approved',
      activity_id = v_activity_id
  where id = p_proposal_id;

  return v_activity_id;
end;
$$;

revoke all on function public.approve_activity_proposal(uuid) from public, anon, authenticated;
grant execute on function public.approve_activity_proposal(uuid) to authenticated;

-- ============================================================
-- 10. Expanded Notifications & Triggers (F-33)
-- ============================================================
alter table public.notifications
  add column if not exists group_id uuid references public.groups (id) on delete cascade,
  add column if not exists group_invitation_id uuid references public.group_invitations (id) on delete cascade,
  add column if not exists group_join_request_id uuid references public.group_join_requests (id) on delete cascade,
  add column if not exists proposal_id uuid references public.activity_proposals (id) on delete cascade;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (
    kind in (
      'activity_invitation',
      'activity_join_request',
      'activity_join_approved',
      'activity_join_rejected',
      'group_join_request',
      'group_join_approved',
      'group_invitation',
      'group_proposal_created',
      'group_proposal_approved',
      'group_proposal_rejected'
    )
  );

create or replace function public.add_member_for_approved_activity_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_host_id uuid;
begin
  select created_by into v_host_id from public.activities where id = new.activity_id;

  if new.status = 'approved' and old.status is distinct from new.status then
    insert into public.activity_members (activity_id, user_id, role, status)
    values (new.activity_id, new.requester_id, 'participant', 'accepted')
    on conflict (activity_id, user_id) do update set status = 'accepted';

    insert into public.notifications (recipient_id, actor_id, activity_id, kind)
    values (new.requester_id, v_host_id, new.activity_id, 'activity_join_approved');
  elsif new.status = 'rejected' and old.status is distinct from new.status then
    insert into public.notifications (recipient_id, actor_id, activity_id, kind)
    values (new.requester_id, v_host_id, new.activity_id, 'activity_join_rejected');
  end if;
  return new;
end;
$$;

create or replace function public.notify_activity_join_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_host_id uuid;
begin
  select created_by into v_host_id from public.activities where id = new.activity_id;
  if v_host_id is not null then
    insert into public.notifications (recipient_id, actor_id, activity_id, kind)
    values (v_host_id, new.requester_id, new.activity_id, 'activity_join_request');
  end if;
  return new;
end;
$$;

create or replace function public.notify_group_join_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, group_id, group_join_request_id, kind)
  select member.user_id, new.requester_id, new.group_id, new.id, 'group_join_request'
  from public.group_members as member
  where member.group_id = new.group_id
    and member.role = 'admin'
    and member.status = 'active';
  return new;
end;
$$;

create or replace function public.add_member_for_approved_group_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'approved' and old.status is distinct from new.status then
    insert into public.group_members (group_id, user_id, role, status)
    values (new.group_id, new.requester_id, 'member', 'active')
    on conflict (group_id, user_id) do update set role = 'member', status = 'active';

    insert into public.notifications (recipient_id, actor_id, group_id, group_join_request_id, kind)
    values (new.requester_id, auth.uid(), new.group_id, new.id, 'group_join_approved');
  end if;
  return new;
end;
$$;

create or replace function public.notify_group_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, group_id, group_invitation_id, kind)
  values (new.invitee_id, new.inviter_id, new.group_id, new.id, 'group_invitation');
  return new;
end;
$$;

create or replace function public.add_member_for_accepted_group_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted' and old.status is distinct from new.status then
    insert into public.group_members (group_id, user_id, role, status)
    values (new.group_id, new.invitee_id, 'member', 'active')
    on conflict (group_id, user_id) do update set role = 'member', status = 'active';
  end if;
  return new;
end;
$$;

drop trigger if exists on_activity_join_request_created on public.activity_join_requests;
create trigger on_activity_join_request_created
after insert on public.activity_join_requests
for each row execute function public.notify_activity_join_request();

drop trigger if exists on_activity_join_request_updated on public.activity_join_requests;
create trigger on_activity_join_request_updated
after update of status on public.activity_join_requests
for each row execute function public.add_member_for_approved_activity_request();

drop trigger if exists on_group_join_request_created on public.group_join_requests;
create trigger on_group_join_request_created
after insert on public.group_join_requests
for each row execute function public.notify_group_join_request();

drop trigger if exists on_group_join_request_approved on public.group_join_requests;
create trigger on_group_join_request_approved
after update of status on public.group_join_requests
for each row execute function public.add_member_for_approved_group_request();

drop trigger if exists on_group_invitation_created on public.group_invitations;
create trigger on_group_invitation_created
after insert on public.group_invitations
for each row execute function public.notify_group_invitation();

drop trigger if exists on_group_invitation_accepted on public.group_invitations;
create trigger on_group_invitation_accepted
after update of status on public.group_invitations
for each row execute function public.add_member_for_accepted_group_invitation();

revoke all on function public.add_member_for_approved_activity_request() from public, anon, authenticated;
revoke all on function public.notify_activity_join_request() from public, anon, authenticated;
revoke all on function public.notify_group_join_request() from public, anon, authenticated;
revoke all on function public.add_member_for_approved_group_request() from public, anon, authenticated;
revoke all on function public.notify_group_invitation() from public, anon, authenticated;
revoke all on function public.add_member_for_accepted_group_invitation() from public, anon, authenticated;
