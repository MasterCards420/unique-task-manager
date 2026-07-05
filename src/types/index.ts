import type { UserRole } from '@/lib/constants'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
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

export interface StatusLabel {
  id: string
  name: string
  color: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface PriorityLabel {
  id: string
  name: string
  color: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TaskGroup {
  id: string
  board_user_id: string
  name: string
  color: string
  sort_order: number
  is_collapsed: boolean
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  description: string | null
  assignee_id: string | null
  client_id: string | null
  status_label_id: string
  priority_label_id: string
  group_id: string | null
  due_date: string | null
  is_archived: boolean
  archived_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface TaskWithRelations extends Task {
  status: string
  status_color: string
  status_sort_order: number
  priority: string
  priority_color: string
  priority_sort_order: number
  assignee_name: string | null
  client_name: string | null
  group_name: string | null
  group_color: string | null
  group_sort_order: number | null
}

export interface TaskComment {
  id: string
  task_id: string
  user_id: string
  content: string
  created_at: string
  updated_at: string
  user?: Profile
}

export interface TaskAttachment {
  id: string
  task_id: string
  uploaded_by: string
  file_name: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

export interface ActivityLogEntry {
  id: string
  task_id: string
  user_id: string | null
  action: string
  field_name: string | null
  old_value: string | null
  new_value: string | null
  created_at: string
  user?: Profile
}

export interface PaginatedTasksResponse {
  tasks: TaskWithRelations[]
  total_count: number
  page: number
  page_size: number
  total_pages: number
}

export interface TaskFilters {
  assignee_id?: string | null
  client_id?: string | null
  status_label_id?: string | null
  priority_label_id?: string | null
  search?: string | null
  is_archived?: boolean
  sort_field?: string
  sort_direction?: 'asc' | 'desc'
  page?: number
  page_size?: number
}
