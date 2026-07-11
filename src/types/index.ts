export type UserRole = 'admin' | 'member'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  color: string
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  name: string
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Status {
  id: string
  name: string
  color: string
  position: number
  is_done: boolean
  is_default: boolean
}

export interface Priority {
  id: string
  name: string
  color: string
  position: number
  is_default: boolean
}

export interface Board {
  id: string
  name: string
  color: string
  position: number
  is_archived: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface BoardGroup {
  id: string
  board_id: string
  name: string
  color: string
  position: number
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  board_id: string
  group_id: string
  title: string
  description: string | null
  status_id: string
  priority_id: string
  assignee_id: string | null
  client_id: string | null
  due_date: string | null
  position: number
  is_archived: boolean
  archived_at: string | null
  completed_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface TaskComment {
  id: string
  task_id: string
  author_id: string
  body: string
  created_at: string
  updated_at: string
}

export interface TaskAttachment {
  id: string
  task_id: string
  uploaded_by: string | null
  file_name: string
  storage_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

export type ActivityKind =
  | 'created'
  | 'status_changed'
  | 'priority_changed'
  | 'assignee_changed'
  | 'client_changed'
  | 'due_changed'
  | 'moved_group'
  | 'title_changed'
  | 'description_changed'
  | 'archived'
  | 'restored'
  | 'attachment_added'
  | 'attachment_removed'

export interface TaskActivity {
  id: number
  task_id: string
  actor_id: string | null
  kind: ActivityKind
  payload: Record<string, unknown>
  created_at: string
}

export type NotificationKind =
  | 'task_assigned'
  | 'status_changed'
  | 'due_changed'
  | 'comment_added'
  | 'due_today'
  | 'overdue'
  | 'automation'

export interface AppNotification {
  id: number
  user_id: string
  actor_id: string | null
  task_id: string | null
  board_id: string | null
  kind: NotificationKind
  payload: {
    task_title?: string
    board_name?: string
    status_name?: string
    status_color?: string
    is_done?: boolean
    due_date?: string
    excerpt?: string
  }
  read_at: string | null
  created_at: string
}

export type AutomationAction = 'move_to_group' | 'archive' | 'notify'

export interface Automation {
  id: string
  board_id: string
  when_status_id: string
  action: AutomationAction
  target_group_id: string | null
  target_user_id: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

/** Everything a board view needs, fetched in two queries and resolved via lookup maps. */
export interface BoardData {
  board: Board
  groups: BoardGroup[]
  tasks: Task[]
}
