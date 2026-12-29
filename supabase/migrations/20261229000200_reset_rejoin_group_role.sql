-- Always assign role = 'member' when a user joins or rejoins a group
-- via an approved join request or accepted invitation.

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
    on conflict (group_id, user_id)
    do update set role = 'member', status = 'active';

    insert into public.notifications (recipient_id, actor_id, group_id, group_join_request_id, kind)
    values (new.requester_id, auth.uid(), new.group_id, new.id, 'group_join_approved');
  end if;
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
    on conflict (group_id, user_id)
    do update set role = 'member', status = 'active';
  end if;
  return new;
end;
$$;

revoke all on function public.add_member_for_approved_group_request() from public, anon, authenticated;
revoke all on function public.add_member_for_accepted_group_invitation() from public, anon, authenticated;
