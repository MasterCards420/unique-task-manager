-- guard_profile_update exists to stop non-admin USERS from self-promoting.
-- System contexts (service key, cron, triggers) have auth.uid() = null and are
-- already outside RLS — let them through.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'רק אדמין יכול לשנות תפקיד או סטטוס פעילות';
    end if;
  end if;
  return new;
end;
$$;
