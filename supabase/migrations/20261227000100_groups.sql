create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_name_length check (char_length(btrim(name)) between 1 and 100)
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'active' check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index groups_created_at_idx on public.groups (created_at desc);
create index group_members_status_idx on public.group_members (group_id, status);

create trigger groups_set_updated_at
before update on public.groups
for each row execute function public.set_updated_at();

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create policy "Groups are visible to signed-in users"
on public.groups for select to authenticated
using (true);

create policy "Group membership counts are visible to signed-in users"
on public.group_members for select to authenticated
using (true);

revoke all on public.groups, public.group_members from anon, authenticated;
grant select on public.groups to authenticated;
grant select (group_id, status) on public.group_members to authenticated;
grant all on public.groups, public.group_members to service_role;

create or replace function public.create_group(p_name text, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  trimmed_name text := btrim(p_name);
  trimmed_description text := nullif(btrim(p_description), '');
  created_group_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required.'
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

  insert into public.groups (name, description, creator_id, is_active)
  values (trimmed_name, trimmed_description, current_user_id, false)
  returning id into created_group_id;

  insert into public.group_members (group_id, user_id, role, status)
  values (created_group_id, current_user_id, 'admin', 'active');

  return created_group_id;
end;
$$;

create or replace function public.sync_group_activation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected_group_id uuid;
begin
  if tg_op = 'DELETE' then
    affected_group_id := old.group_id;
  else
    affected_group_id := new.group_id;
  end if;

  update public.groups
  set is_active = (
    select count(*) >= 4
    from public.group_members as member
    where member.group_id = affected_group_id
      and member.status = 'active'
  )
  where id = affected_group_id;

  return null;
end;
$$;

create trigger group_members_sync_activation
after insert or update of status or delete on public.group_members
for each row execute function public.sync_group_activation();

revoke all on function public.create_group(text, text) from public, anon, authenticated;
grant execute on function public.create_group(text, text) to authenticated;
revoke all on function public.sync_group_activation() from public, anon, authenticated;
