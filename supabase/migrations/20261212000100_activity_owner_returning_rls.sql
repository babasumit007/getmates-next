drop policy if exists "Activities are visible to authorized users" on public.activities;

create policy "Activities are visible to authorized users"
on public.activities for select to authenticated
using (
  created_by = (select auth.uid())
  or (select public.can_view_activity(id))
);
