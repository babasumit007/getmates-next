-- Phase 2 migration:
-- Attendance tracking (F-31), peer ratings & reputation (F-32),
-- activity merging (F-21), merged notification kind.

-- ============================================================
-- 1. Attendance tracking (F-31)
-- ============================================================
alter table public.activity_members
  add column if not exists attendance_status text not null default 'pending'
    check (attendance_status in ('pending', 'attended', 'no_show'));

create or replace function public.mark_attendance(
  p_activity_id uuid,
  p_user_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_activity_host(p_activity_id) then
    raise exception 'Only the activity host or admin can mark attendance.'
      using errcode = '42501';
  end if;

  if p_status not in ('pending', 'attended', 'no_show') then
    raise exception 'Invalid attendance status.' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.activities
    where id = p_activity_id
      and status in ('published', 'completed')
  ) then
    raise exception 'Attendance can only be updated for published or completed activities.'
      using errcode = '23514';
  end if;

  update public.activity_members
  set attendance_status = p_status
  where activity_id = p_activity_id
    and user_id = p_user_id
    and status = 'accepted';

  if not found then
    raise exception 'Participant membership not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.mark_attendance(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.mark_attendance(uuid, uuid, text) to authenticated;

-- ============================================================
-- 2. Peer ratings & reputation (F-32)
-- ============================================================
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  rater_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  ratee_id uuid not null references public.profiles (id) on delete cascade,
  score integer not null check (score between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  constraint ratings_not_self check (rater_id <> ratee_id),
  constraint ratings_unique_per_activity unique (activity_id, rater_id, ratee_id)
);

create index if not exists ratings_ratee_idx on public.ratings (ratee_id, created_at desc);

alter table public.ratings enable row level security;

create or replace function public.can_rate_participant(p_activity_id uuid, p_ratee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.uid()) <> p_ratee_id
    and not public.is_blocked_with_current_user(p_ratee_id)
    and exists (
      select 1
      from public.activities
      where id = p_activity_id
        and status = 'completed'
    )
    and exists (
      select 1
      from public.activity_members
      where activity_id = p_activity_id
        and user_id = (select auth.uid())
        and status = 'accepted'
        and attendance_status = 'attended'
    )
    and exists (
      select 1
      from public.activity_members
      where activity_id = p_activity_id
        and user_id = p_ratee_id
        and status = 'accepted'
        and attendance_status = 'attended'
    );
$$;

revoke all on function public.can_rate_participant(uuid, uuid) from public, anon;
grant execute on function public.can_rate_participant(uuid, uuid) to authenticated;

create policy "Authenticated users read ratings excluding blocked users"
on public.ratings for select to authenticated
using (
  not (select public.is_blocked_with_current_user(rater_id))
  and not (select public.is_blocked_with_current_user(ratee_id))
);

create policy "Attended members rate other attended members on completed activities"
on public.ratings for insert to authenticated
with check (
  rater_id = (select auth.uid())
  and (select public.can_rate_participant(activity_id, ratee_id))
);

revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to authenticated;
grant insert (activity_id, ratee_id, score, comment) on public.ratings to authenticated;
grant all on public.ratings to service_role;

create or replace function public.get_member_reputation(p_user_id uuid)
returns table (average_score numeric, rating_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(round(avg(score)::numeric, 2), 0)::numeric as average_score,
    count(*)::bigint as rating_count
  from public.ratings
  where ratee_id = p_user_id;
$$;

revoke all on function public.get_member_reputation(uuid) from public, anon;
grant execute on function public.get_member_reputation(uuid) to authenticated;

-- ============================================================
-- 3. Activity merging (F-21)
-- ============================================================
alter table public.activities
  add column if not exists merged_into_id uuid
    references public.activities (id) on delete set null;

alter table public.activities drop constraint if exists activities_status_check;
alter table public.activities
  add constraint activities_status_check
  check (status in ('draft', 'published', 'cancelled', 'completed', 'merged'));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (
    kind in (
      'activity_invitation',
      'activity_join_request',
      'activity_join_approved',
      'activity_join_rejected',
      'activity_merged',
      'group_join_request',
      'group_join_approved',
      'group_invitation',
      'group_proposal_created',
      'group_proposal_approved',
      'group_proposal_rejected'
    )
  );

create or replace function public.guard_activity_terminal_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status in ('cancelled', 'completed', 'merged') and new.status is distinct from old.status then
    raise exception 'activity_status_is_terminal' using errcode = '23514';
  end if;

  if new.status in ('cancelled', 'completed', 'merged') and old.status is distinct from new.status then
    delete from public.activity_messages where activity_id = new.id;
  end if;

  return new;
end;
$$;

create or replace function public.merge_activities(
  p_source_activity_id uuid,
  p_target_activity_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.activities%rowtype;
  v_target public.activities%rowtype;
begin
  if p_source_activity_id = p_target_activity_id then
    raise exception 'Cannot merge an activity into itself.' using errcode = '22023';
  end if;

  if not public.is_activity_host(p_source_activity_id)
    or not public.is_activity_host(p_target_activity_id)
  then
    raise exception 'You must host both activities to merge them.' using errcode = '42501';
  end if;

  select * into v_source from public.activities where id = p_source_activity_id for update;
  select * into v_target from public.activities where id = p_target_activity_id for update;

  if not found or v_source.id is null or v_target.id is null then
    raise exception 'Activity not found.' using errcode = 'P0002';
  end if;

  if v_source.status <> 'published' or v_target.status <> 'published' then
    raise exception 'Only published activities can be merged.' using errcode = '23514';
  end if;

  if v_source.merged_into_id is not null or v_target.merged_into_id = p_source_activity_id then
    raise exception 'Circular or duplicate merge is not allowed.' using errcode = '23514';
  end if;

  insert into public.activity_members (activity_id, user_id, role, status)
  select p_target_activity_id, member.user_id, 'participant', 'accepted'
  from public.activity_members as member
  where member.activity_id = p_source_activity_id
    and member.status = 'accepted'
    and member.user_id <> v_target.created_by
  on conflict (activity_id, user_id) do nothing;

  insert into public.notifications (recipient_id, actor_id, activity_id, kind)
  select member.user_id, auth.uid(), p_target_activity_id, 'activity_merged'
  from public.activity_members as member
  where member.activity_id = p_source_activity_id
    and member.status = 'accepted'
    and member.user_id <> auth.uid();

  delete from public.activity_messages where activity_id = p_source_activity_id;

  update public.activities
  set status = 'merged',
      merged_into_id = p_target_activity_id
  where id = p_source_activity_id;
end;
$$;

revoke all on function public.merge_activities(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_activities(uuid, uuid) to authenticated;
