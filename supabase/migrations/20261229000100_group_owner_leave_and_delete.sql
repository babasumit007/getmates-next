-- Prevent the last active group admin from leaving without transferring ownership or deleting the group.

create or replace function public.leave_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_admin_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select role into v_role
  from public.group_members
  where group_id = p_group_id
    and user_id = v_user_id
    and status = 'active'
  for update;

  if not found then
    return;
  end if;

  if v_role = 'admin' then
    select count(*) into v_admin_count
    from public.group_members
    where group_id = p_group_id
      and role = 'admin'
      and status = 'active';

    if v_admin_count <= 1 then
      raise exception 'Assign another admin or delete the group before leaving.'
        using errcode = '23514';
    end if;
  end if;

  update public.group_members
  set status = 'left'
  where group_id = p_group_id
    and user_id = v_user_id
    and status = 'active';
end;
$$;

create or replace function public.transfer_group_admin_and_leave(
  p_group_id uuid,
  p_new_admin_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if p_new_admin_id is null or p_new_admin_id = v_user_id then
    raise exception 'Choose another active member as the new admin.'
      using errcode = '22023';
  end if;

  if not public.is_group_admin(p_group_id) then
    raise exception 'Only an active group admin can transfer ownership.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.group_members
    where group_id = p_group_id
      and user_id = p_new_admin_id
      and status = 'active'
  ) then
    raise exception 'Selected member is not active in this group.'
      using errcode = 'P0002';
  end if;

  update public.group_members
  set role = 'admin'
  where group_id = p_group_id
    and user_id = p_new_admin_id
    and status = 'active';

  update public.groups
  set creator_id = p_new_admin_id
  where id = p_group_id
    and creator_id = v_user_id;

  update public.group_members
  set status = 'left'
  where group_id = p_group_id
    and user_id = v_user_id
    and status = 'active';
end;
$$;

create or replace function public.delete_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only an active group admin can delete this group.'
      using errcode = '42501';
  end if;

  delete from public.groups where id = p_group_id;
end;
$$;

revoke all on function public.leave_group(uuid) from public, anon, authenticated;
revoke all on function public.transfer_group_admin_and_leave(uuid, uuid) from public, anon, authenticated;
revoke all on function public.delete_group(uuid) from public, anon, authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.transfer_group_admin_and_leave(uuid, uuid) to authenticated;
grant execute on function public.delete_group(uuid) to authenticated;
