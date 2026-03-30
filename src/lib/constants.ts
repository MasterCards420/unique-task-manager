export const TASK_STATUSES = ['לביצוע', 'בתהליך', 'ממתין', 'בוצע'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['דחוף', 'גבוה', 'רגיל', 'נמוך'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const STATUS_COLORS: Record<TaskStatus, string> = {
  'לביצוע': 'bg-blue-500',
  'בתהליך': 'bg-amber-500',
  'ממתין': 'bg-purple-500',
  'בוצע': 'bg-emerald-500',
}

export const STATUS_TEXT_COLORS: Record<TaskStatus, string> = {
  'לביצוע': 'text-blue-700 bg-blue-50 border-blue-200',
  'בתהליך': 'text-amber-700 bg-amber-50 border-amber-200',
  'ממתין': 'text-purple-700 bg-purple-50 border-purple-200',
  'בוצע': 'text-emerald-700 bg-emerald-50 border-emerald-200',
}

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  'דחוף': 'text-red-700 bg-red-50 border-red-200',
  'גבוה': 'text-orange-700 bg-orange-50 border-orange-200',
  'רגיל': 'text-slate-700 bg-slate-50 border-slate-200',
  'נמוך': 'text-gray-500 bg-gray-50 border-gray-200',
}

export const USER_ROLES = ['admin', 'member'] as const
export type UserRole = (typeof USER_ROLES)[number]
