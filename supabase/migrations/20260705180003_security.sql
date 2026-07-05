-- Unique Tasks v2 — RLS, storage, realtime
-- Model: open agency. Every ACTIVE member reads/writes the shared workspace;
-- admin owns team, labels, automations, clients admin and hard deletes.

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.statuses enable row level security;
alter table public.priorities enable row level security;
alter table public.boards enable row level security;
alter table public.board_groups enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_attachments enable row level security;
alter table public.task_activity enable row level security;
alter table public.notifications enable row level security;
alter table public.automations enable row level security;

-- profiles: pending users see only themselves; active members see everyone.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_active_member());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- clients: any member can add (it happens mid-flow); admin curates.
create policy clients_select on public.clients for select to authenticated
  using (public.is_active_member());
create policy clients_insert on public.clients for insert to authenticated
  with check (public.is_active_member());
create policy clients_update on public.clients for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy clients_delete on public.clients for delete to authenticated
  using (public.is_admin());

-- labels: admin manages
create policy statuses_select on public.statuses for select to authenticated
  using (public.is_active_member());
create policy statuses_write on public.statuses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy priorities_select on public.priorities for select to authenticated
  using (public.is_active_member());
create policy priorities_write on public.priorities for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- boards
create policy boards_select on public.boards for select to authenticated
  using (public.is_active_member());
create policy boards_insert on public.boards for insert to authenticated
  with check (public.is_active_member());
create policy boards_update on public.boards for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());
create policy boards_delete on public.boards for delete to authenticated
  using (public.is_admin() or (public.is_active_member() and created_by = auth.uid()));

-- groups: deleting requires the group to be empty (UI moves tasks first).
create policy groups_select on public.board_groups for select to authenticated
  using (public.is_active_member());
create policy groups_insert on public.board_groups for insert to authenticated
  with check (public.is_active_member());
create policy groups_update on public.board_groups for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());
create policy groups_delete on public.board_groups for delete to authenticated
  using (public.is_active_member()
         and not exists (select 1 from public.tasks t where t.group_id = board_groups.id));

-- tasks: collaborative by default; hard delete is admin-only (archive is the normal path).
create policy tasks_select on public.tasks for select to authenticated
  using (public.is_active_member());
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_active_member());
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_admin());

-- comments: edit/delete your own; admin can moderate.
create policy comments_select on public.task_comments for select to authenticated
  using (public.is_active_member());
create policy comments_insert on public.task_comments for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());
create policy comments_update on public.task_comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy comments_delete on public.task_comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- attachments
create policy attachments_select on public.task_attachments for select to authenticated
  using (public.is_active_member());
create policy attachments_insert on public.task_attachments for insert to authenticated
  with check (public.is_active_member() and uploaded_by = auth.uid());
create policy attachments_delete on public.task_attachments for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_admin());

-- activity: read-only for clients; triggers (definer) write.
create policy activity_select on public.task_activity for select to authenticated
  using (public.is_active_member());

-- notifications: strictly personal.
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- automations: visible to all, managed by admin.
create policy automations_select on public.automations for select to authenticated
  using (public.is_active_member());
create policy automations_write on public.automations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ─── Storage ─────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('task-attachments', 'task-attachments', false, 26214400)
on conflict (id) do nothing;

create policy attachments_bucket_read on storage.objects for select to authenticated
  using (bucket_id = 'task-attachments' and public.is_active_member());
create policy attachments_bucket_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'task-attachments' and public.is_active_member());
create policy attachments_bucket_delete on storage.objects for delete to authenticated
  using (bucket_id = 'task-attachments' and (owner = auth.uid() or public.is_admin()));

-- ─── Realtime ────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.boards, public.board_groups, public.tasks,
  public.task_comments, public.task_attachments, public.notifications;
