create or replace function public.prevent_gender_and_dob_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.gender is not null and new.gender is distinct from old.gender then
    raise exception 'Gender cannot be changed once set.'
      using errcode = '23514';
  end if;
  if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth then
    raise exception 'Date of birth cannot be changed once set.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_lock_gender_and_dob on public.profiles;
create trigger profiles_lock_gender_and_dob
before update on public.profiles
for each row
execute function public.prevent_gender_and_dob_change();
