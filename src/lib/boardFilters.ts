import type { Task } from '@/types'

export interface BoardFilters {
  search: string
  memberId: string | null
  statusId: string | null
  clientId: string | null
}

export const EMPTY_FILTERS: BoardFilters = { search: '', memberId: null, statusId: null, clientId: null }

export function applyFilters(tasks: Task[], f: BoardFilters): Task[] {
  return tasks.filter((t) =>
    (!f.search || t.title.includes(f.search)) &&
    (!f.memberId || t.assignee_id === f.memberId) &&
    (!f.statusId || t.status_id === f.statusId) &&
    (!f.clientId || t.client_id === f.clientId)
  )
}
