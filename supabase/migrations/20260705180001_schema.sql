-- Unique Tasks v2 — schema
-- Shared Monday-style boards for Unique Group. Hebrew/RTL product; data in Hebrew.

create extension if not exists pg_trgm;

-- ─── Team ────────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'member')),
  -- Approval gate: signups are open but useless until an admin activates the member.
  is_active boolean not null default false,
  color text not null default '#579bfc',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Clients (the agency's hotels) ───────────────────────────────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  contact_email text,
  contact_phone text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Global labels ───────────────────────────────────────────────────────────
create table public.statuses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null,
  position double precision not null,
  -- Semantics for automations/metrics: which status means "finished".
  is_done boolean not null default false,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index statuses_one_default on public.statuses (is_default) where is_default;

create table public.priorities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null,
  position double precision not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index priorities_one_default on public.priorities (is_default) where is_default;

-- ─── Boards ──────────────────────────────────────────────────────────────────
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#1e3a5f',
  position double precision not null default 0,
  is_archived boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.board_groups (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  name text not null,
  color text not null default '#579bfc',
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index board_groups_board_idx on public.board_groups (board_id, position);

-- ─── Tasks ───────────────────────────────────────────────────────────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  group_id uuid not null references public.board_groups(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  status_id uuid not null references public.statuses(id) on delete restrict,
  priority_id uuid not null references public.priorities(id) on delete restrict,
  assignee_id uuid references public.profiles(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  due_date date,
  position double precision not null default 0,
  is_archived boolean not null default false,
  archived_at timestamptz,
  completed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_board_idx on public.tasks (board_id, group_id, position) where not is_archived;
create index tasks_assignee_idx on public.tasks (assignee_id) where not is_archived;
create index tasks_client_idx on public.tasks (client_id);
create index tasks_due_idx on public.tasks (due_date) where not is_archived;
create index tasks_title_trgm on public.tasks using gin (title gin_trgm_ops);

-- ─── Collaboration ───────────────────────────────────────────────────────────
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  file_size bigint,
  mime_type text,
  created_at timestamptz not null default now()
);
create index task_attachments_task_idx on public.task_attachments (task_id);

-- Written exclusively by triggers — an audit trail the client can't fake.
create table public.task_activity (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index task_activity_task_idx on public.task_activity (task_id, created_at desc);

-- Generated by triggers + pg_cron; payload snapshots everything the UI renders.
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  task_id uuid references public.tasks(id) on delete cascade,
  board_id uuid references public.boards(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- ─── Automations ─────────────────────────────────────────────────────────────
-- "כשסטטוס הופך ל-X → פעולה". Flat columns over jsonb: three recipes, all validatable.
-- Actions never change status, so automation chains cannot loop by construction.
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  when_status_id uuid not null references public.statuses(id) on delete cascade,
  action text not null check (action in ('move_to_group', 'archive', 'notify')),
  target_group_id uuid references public.board_groups(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete cascade,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (action = 'move_to_group' and target_group_id is not null)
    or (action = 'archive')
    or (action = 'notify' and target_user_id is not null)
  )
);
create index automations_board_idx on public.automations (board_id) where is_active;
