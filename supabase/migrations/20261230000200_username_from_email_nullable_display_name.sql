-- Allow display_name to remain blank (null) and populate username from email prefix on signup.

alter table public.profiles
  alter column display_name drop not null;

alter table public.profiles
  drop constraint if exists profiles_display_name_length;

alter table public.profiles
  add constraint profiles_display_name_length check (
    display_name is null or char_length(btrim(display_name)) between 1 and 80
  );

create or replace function public.generate_unique_username(p_raw text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text;
  base_name text;
  candidate text;
  suffix integer := 2;
begin
  cleaned := btrim(regexp_replace(lower(btrim(coalesce(p_raw, ''))), '[^a-z0-9_]+', '_', 'g'), '_');

  if char_length(cleaned) < 3 then
    base_name := left('user_' || coalesce(nullif(cleaned, ''), 'member'), 30);
  else
    base_name := left(cleaned, 30);
  end if;

  candidate := base_name;

  while exists (
    select 1
    from public.profiles
    where lower(username) = lower(candidate)
  ) loop
    if suffix > 100 then
      return left(base_name, 21) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    end if;
    candidate := left(base_name, 30 - char_length('_' || suffix::text)) || '_' || suffix::text;
    suffix := suffix + 1;
  end loop;

  return candidate;
end;
$$;

revoke execute on function public.generate_unique_username(text) from public, anon, authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_prefix text;
  initial_username text;
  initial_display_name text;
begin
  email_prefix := split_part(coalesce(new.email, ''), '@', 1);
  initial_username := public.generate_unique_username(email_prefix);
  initial_display_name := left(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    80
  );

  insert into public.profiles (id, username, display_name)
  values (new.id, initial_username, initial_display_name);

  return new;
end;
$$;

-- Backfill existing profiles that do not yet have a username.
-- If display_name was auto-filled with the email prefix (or 'New member'), clear it so Profile shows it blank.
do $$
declare
  rec record;
  email_prefix text;
  generated_username text;
begin
  for rec in
    select p.id, p.display_name, u.email
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.username is null
  loop
    email_prefix := split_part(coalesce(rec.email, ''), '@', 1);
    generated_username := public.generate_unique_username(email_prefix);

    update public.profiles
    set
      username = generated_username,
      display_name = case
        when rec.display_name is null then null
        when lower(btrim(rec.display_name)) = lower(btrim(email_prefix)) then null
        when rec.display_name = 'New member' then null
        else rec.display_name
      end
    where id = rec.id;
  end loop;
end;
$$;
