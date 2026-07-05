-- Unique Tasks v2 — server-side logic (triggers own the collaboration semantics)

-- ─── Auth helpers ────────────────────────────────────────────────────────────
create or replace function public.is_active_member()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active and role = 'admin'
  );
$$;

-- ─── Profile bootstrap ───────────────────────────────────────────────────────
-- Open signup + approval gate. Nadav's email boots as active admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_admin_emails text[] := array['marketing@uniquehotels.co.il'];
  v_is_admin boolean;
  v_palette text[] := array['#e2445c','#fdab3d','#00c875','#579bfc','#a25ddc','#66ccff','#ff642e','#7f5347','#c4c4c4','#037f4c','#cab641'];
begin
  v_is_admin := lower(new.email) = any (v_admin_emails);
  insert into public.profiles (id, email, full_name, role, is_active, color)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    case when v_is_admin then 'admin' else 'member' end,
    v_is_admin,
    v_palette[1 + (('x' || substr(md5(new.id::text), 1, 6))::bit(24)::int % array_length(v_palette, 1))]
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── updated_at ──────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','clients','statuses','priorities','boards','board_groups','tasks','task_comments','automations']
  loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end;
$$;

-- Members may edit their own profile, but never promote or activate themselves.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'רק אדמין יכול לשנות תפקיד או סטטוס פעילות';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_profile_update before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ─── Position defaults (append to end of list) ───────────────────────────────
create or replace function public.set_task_position()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.position = 0 then
    select coalesce(max(position), 0) + 1024 into new.position
    from public.tasks where group_id = new.group_id;
  end if;
  return new;
end;
$$;
create trigger set_task_position before insert on public.tasks
  for each row execute function public.set_task_position();

create or replace function public.set_group_position()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.position = 0 then
    select coalesce(max(position), 0) + 1024 into new.position
    from public.board_groups where board_id = new.board_id;
  end if;
  return new;
end;
$$;
create trigger set_group_position before insert on public.board_groups
  for each row execute function public.set_group_position();

create or replace function public.set_board_position()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.position = 0 then
    select coalesce(max(position), 0) + 1024 into new.position from public.boards;
  end if;
  return new;
end;
$$;
create trigger set_board_position before insert on public.boards
  for each row execute function public.set_board_position();

-- Every new board gets a first group, so tasks always have a home.
create or replace function public.create_default_group()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.board_groups (board_id, name, color)
  values (new.id, 'משימות', new.color);
  return new;
end;
$$;
create trigger create_default_group after insert on public.boards
  for each row execute function public.create_default_group();

-- ─── completed_at + archived_at maintenance ─────────────────────────────────
create or replace function public.maintain_task_timestamps()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_done boolean;
begin
  if new.status_id is distinct from old.status_id then
    select is_done into v_done from public.statuses where id = new.status_id;
    new.completed_at := case when v_done then now() else null end;
  end if;
  if new.is_archived and not old.is_archived then
    new.archived_at := now();
  elsif not new.is_archived and old.is_archived then
    new.archived_at := null;
  end if;
  return new;
end;
$$;
create trigger maintain_task_timestamps before update on public.tasks
  for each row execute function public.maintain_task_timestamps();

-- ─── Activity log ────────────────────────────────────────────────────────────
create or replace function public.log_task_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_via jsonb := case when coalesce(current_setting('app.via_automation', true), '') = '1'
                      then '{"via": "automation"}'::jsonb else '{}'::jsonb end;
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'created', v_via);
    return new;
  end if;

  if new.status_id is distinct from old.status_id then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    select new.id, v_actor, 'status_changed', v_via || jsonb_build_object(
      'old', (select jsonb_build_object('name', name, 'color', color) from public.statuses where id = old.status_id),
      'new', (select jsonb_build_object('name', name, 'color', color, 'is_done', is_done) from public.statuses where id = new.status_id));
  end if;
  if new.priority_id is distinct from old.priority_id then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    select new.id, v_actor, 'priority_changed', v_via || jsonb_build_object(
      'old', (select jsonb_build_object('name', name, 'color', color) from public.priorities where id = old.priority_id),
      'new', (select jsonb_build_object('name', name, 'color', color) from public.priorities where id = new.priority_id));
  end if;
  if new.assignee_id is distinct from old.assignee_id then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    select new.id, v_actor, 'assignee_changed', v_via || jsonb_build_object(
      'old', (select full_name from public.profiles where id = old.assignee_id),
      'new', (select full_name from public.profiles where id = new.assignee_id));
  end if;
  if new.client_id is distinct from old.client_id then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    select new.id, v_actor, 'client_changed', v_via || jsonb_build_object(
      'old', (select name from public.clients where id = old.client_id),
      'new', (select name from public.clients where id = new.client_id));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'due_changed', v_via || jsonb_build_object('old', old.due_date, 'new', new.due_date));
  end if;
  if new.group_id is distinct from old.group_id then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    select new.id, v_actor, 'moved_group', v_via || jsonb_build_object(
      'old', (select name from public.board_groups where id = old.group_id),
      'new', (select name from public.board_groups where id = new.group_id));
  end if;
  if new.title is distinct from old.title then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'title_changed', v_via || jsonb_build_object('old', old.title, 'new', new.title));
  end if;
  if (new.description is distinct from old.description) then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'description_changed', v_via);
  end if;
  if new.is_archived and not old.is_archived then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'archived', v_via);
  elsif not new.is_archived and old.is_archived then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.id, v_actor, 'restored', v_via);
  end if;
  return new;
end;
$$;
create trigger log_task_activity after insert or update on public.tasks
  for each row execute function public.log_task_activity();

create or replace function public.log_attachment_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (new.task_id, auth.uid(), 'attachment_added', jsonb_build_object('file_name', new.file_name));
    return new;
  else
    insert into public.task_activity (task_id, actor_id, kind, payload)
    values (old.task_id, auth.uid(), 'attachment_removed', jsonb_build_object('file_name', old.file_name));
    return old;
  end if;
end;
$$;
create trigger log_attachment_activity after insert or delete on public.task_attachments
  for each row execute function public.log_attachment_activity();

-- ─── Notifications ───────────────────────────────────────────────────────────
create or replace function public.task_snapshot(p_task public.tasks)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'task_title', p_task.title,
    'board_name', (select name from public.boards where id = p_task.board_id)
  );
$$;

create or replace function public.notify_task_changes()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_snap jsonb := public.task_snapshot(new);
  v_status record;
begin
  if tg_op = 'INSERT' then
    if new.assignee_id is not null and new.assignee_id is distinct from v_actor then
      insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
      values (new.assignee_id, v_actor, new.id, new.board_id, 'task_assigned', v_snap);
    end if;
    return new;
  end if;

  -- Reassignment
  if new.assignee_id is distinct from old.assignee_id
     and new.assignee_id is not null
     and new.assignee_id is distinct from v_actor then
    insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
    values (new.assignee_id, v_actor, new.id, new.board_id, 'task_assigned', v_snap);
  end if;

  -- Status change → assignee + creator (minus actor, deduped)
  if new.status_id is distinct from old.status_id then
    select name, color, is_done into v_status from public.statuses where id = new.status_id;
    insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
    select distinct u, v_actor, new.id, new.board_id, 'status_changed',
           v_snap || jsonb_build_object('status_name', v_status.name, 'status_color', v_status.color, 'is_done', v_status.is_done)
    from unnest(array[new.assignee_id, new.created_by]) as u
    where u is not null and u is distinct from v_actor;
  end if;

  -- Due date change → assignee
  if new.due_date is distinct from old.due_date
     and new.assignee_id is not null
     and new.assignee_id is distinct from v_actor then
    insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
    values (new.assignee_id, v_actor, new.id, new.board_id, 'due_changed',
            v_snap || jsonb_build_object('due_date', new.due_date));
  end if;
  return new;
end;
$$;
create trigger notify_task_changes after insert or update on public.tasks
  for each row execute function public.notify_task_changes();

-- Comment → everyone involved in the task (creator, assignee, prior commenters), minus the author.
create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_task public.tasks;
begin
  select * into v_task from public.tasks where id = new.task_id;
  insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
  select distinct u, new.author_id, new.task_id, v_task.board_id, 'comment_added',
         public.task_snapshot(v_task) || jsonb_build_object('excerpt', left(new.body, 140))
  from (
    select v_task.created_by as u
    union select v_task.assignee_id
    union select author_id from public.task_comments where task_id = new.task_id
  ) participants
  where u is not null and u is distinct from new.author_id;
  return new;
end;
$$;
create trigger notify_comment after insert on public.task_comments
  for each row execute function public.notify_comment();

-- ─── Automations engine ──────────────────────────────────────────────────────
create or replace function public.run_automations()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  a record;
  v_status_name text;
begin
  for a in
    select * from public.automations
    where board_id = new.board_id
      and when_status_id = new.status_id
      and is_active
  loop
    perform set_config('app.via_automation', '1', true);
    if a.action = 'move_to_group' and new.group_id is distinct from a.target_group_id
       and exists (select 1 from public.board_groups where id = a.target_group_id and board_id = new.board_id) then
      update public.tasks set group_id = a.target_group_id where id = new.id;
    elsif a.action = 'archive' and not new.is_archived then
      update public.tasks set is_archived = true where id = new.id;
    elsif a.action = 'notify' then
      select name into v_status_name from public.statuses where id = new.status_id;
      if a.target_user_id is distinct from auth.uid() then
        insert into public.notifications (user_id, actor_id, task_id, board_id, kind, payload)
        values (a.target_user_id, auth.uid(), new.id, new.board_id, 'automation',
                public.task_snapshot(new) || jsonb_build_object('status_name', v_status_name));
      end if;
    end if;
    perform set_config('app.via_automation', '', true);
  end loop;
  return new;
end;
$$;
create trigger run_automations after update of status_id on public.tasks
  for each row
  when (old.status_id is distinct from new.status_id)
  execute function public.run_automations();

-- ─── Due-date reminders (pg_cron, daily) ─────────────────────────────────────
create or replace function public.notify_due_tasks()
returns void language plpgsql security definer set search_path = public
as $$
begin
  -- Due today
  insert into public.notifications (user_id, task_id, board_id, kind, payload)
  select t.assignee_id, t.id, t.board_id, 'due_today',
         public.task_snapshot(t) || jsonb_build_object('due_date', t.due_date)
  from public.tasks t
  join public.statuses s on s.id = t.status_id
  where t.assignee_id is not null
    and not t.is_archived and not s.is_done
    and t.due_date = (now() at time zone 'Asia/Jerusalem')::date;

  -- Became overdue yesterday (single ping, not a daily nag)
  insert into public.notifications (user_id, task_id, board_id, kind, payload)
  select t.assignee_id, t.id, t.board_id, 'overdue',
         public.task_snapshot(t) || jsonb_build_object('due_date', t.due_date)
  from public.tasks t
  join public.statuses s on s.id = t.status_id
  where t.assignee_id is not null
    and not t.is_archived and not s.is_done
    and t.due_date = (now() at time zone 'Asia/Jerusalem')::date - 1;
end;
$$;
