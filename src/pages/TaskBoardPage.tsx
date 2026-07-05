import { useState, useMemo, useCallback } from 'react'
import {
  Plus,
  Search,
  ChevronDown,
  ChevronLeft,
  Filter,
  ArrowUpDown,
  Paperclip,
} from 'lucide-react'
import { useTasks, useCreateTask, useUpdateTask } from '@/hooks/useTasks'
import { useTeam } from '@/hooks/useTeam'
import { useClients } from '@/hooks/useClients'
import { useBoard } from '@/contexts/BoardContext'
import { useTasksRealtime } from '@/hooks/useRealtime'
import { useStatusLabels, usePriorityLabels } from '@/hooks/useLabels'
import { useTaskGroups, useUpdateGroup, useCreateGroup } from '@/hooks/useGroups'
import type { TaskWithRelations, TaskFilters } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import StatusCell from '@/components/tasks/StatusCell'
import PriorityCell from '@/components/tasks/PriorityCell'
import AssigneeCell from '@/components/tasks/AssigneeCell'
import ClientCell from '@/components/tasks/ClientCell'
import DueDateCell from '@/components/tasks/DueDateCell'
import TaskFormDialog from '@/components/tasks/TaskFormDialog'

export default function TaskBoardPage() {
  const { selectedBoardUserId } = useBoard()
  const { data: members = [] } = useTeam()
  const { data: clients = [] } = useClients()
  const { data: statusLabels = [] } = useStatusLabels()
  const { data: priorityLabels = [] } = usePriorityLabels()
  const { data: groups = [] } = useTaskGroups(selectedBoardUserId)
  const updateGroup = useUpdateGroup()
  const createGroup = useCreateGroup()
  useTasksRealtime()

  const [search, setSearch] = useState('')
  const [filterClient, setFilterClient] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterPriority, setFilterPriority] = useState<string>('all')
  const [sortField, setSortField] = useState('created_at')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogGroupId, setDialogGroupId] = useState<string | null>(null)

  // Inline quick-add state per group
  const [quickAddGroupId, setQuickAddGroupId] = useState<string | null>(null)
  const [quickAddTitle, setQuickAddTitle] = useState('')

  const boardMember = members.find((m) => m.id === selectedBoardUserId)
  const boardName = boardMember?.full_name ?? ''

  // Default label IDs for "בתהליך עבודה" status and "בינוני" priority
  const defaultStatusLabelId = statusLabels.find((s) => s.name === 'בתהליך עבודה')?.id ?? statusLabels[0]?.id ?? ''
  const defaultPriorityLabelId = priorityLabels.find((p) => p.name === 'בינוני')?.id ?? priorityLabels[0]?.id ?? ''

  const filters: TaskFilters = {
    assignee_id: selectedBoardUserId,
    client_id: filterClient !== 'all' ? filterClient : null,
    status_label_id: filterStatus !== 'all' ? filterStatus : null,
    priority_label_id: filterPriority !== 'all' ? filterPriority : null,
    search: search.trim() || null,
    is_archived: false,
    sort_field: sortField,
    sort_direction: sortDir,
    page,
    page_size: 50,
  }

  const { data, isLoading } = useTasks(filters)
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()

  const tasks = data?.tasks ?? []
  const totalCount = data?.total_count ?? 0
  const totalPages = data?.total_pages ?? 1

  // Group tasks by group_id
  const grouped = useMemo(() => {
    const map: Record<string, TaskWithRelations[]> = {}
    // Initialize groups
    for (const g of groups) {
      map[g.id] = []
    }
    map['__ungrouped__'] = []
    for (const task of tasks) {
      if (task.group_id && map[task.group_id]) {
        map[task.group_id].push(task)
      } else {
        map['__ungrouped__'].push(task)
      }
    }
    return map
  }, [tasks, groups])

  const handleUpdateField = useCallback(
    async (taskId: string, field: string, value: string | null) => {
      try {
        await updateTask.mutateAsync({ id: taskId, [field]: value } as any)
      } catch {
        toast.error('שגיאה בעדכון המשימה')
      }
    },
    [updateTask]
  )

  const handleCreate = async (data: {
    title: string
    description?: string
    assignee_id?: string
    client_id?: string
    status_label_id: string
    priority_label_id: string
    group_id?: string | null
    due_date?: string
  }) => {
    try {
      await createTask.mutateAsync({
        title: data.title,
        description: data.description || undefined,
        assignee_id: data.assignee_id || selectedBoardUserId,
        client_id: data.client_id || null,
        status_label_id: data.status_label_id,
        priority_label_id: data.priority_label_id,
        group_id: data.group_id || null,
        due_date: data.due_date || null,
      })
      setDialogOpen(false)
      toast.success('המשימה נוצרה בהצלחה')
    } catch {
      toast.error('שגיאה ביצירת המשימה')
    }
  }

  const handleQuickAdd = async (groupId: string) => {
    if (!quickAddTitle.trim()) return
    try {
      await createTask.mutateAsync({
        title: quickAddTitle.trim(),
        assignee_id: selectedBoardUserId,
        status_label_id: defaultStatusLabelId,
        priority_label_id: defaultPriorityLabelId,
        group_id: groupId === '__ungrouped__' ? null : groupId,
      })
      setQuickAddTitle('')
      setQuickAddGroupId(null)
      toast.success('המשימה נוצרה בהצלחה')
    } catch {
      toast.error('שגיאה ביצירת המשימה')
    }
  }

  const toggleGroupCollapse = async (groupId: string) => {
    const group = groups.find((g) => g.id === groupId)
    if (!group) return
    try {
      await updateGroup.mutateAsync({
        id: groupId,
        is_collapsed: !group.is_collapsed,
      })
    } catch {
      // silently fail
    }
  }

  const handleAddGroup = async () => {
    if (!selectedBoardUserId) return
    try {
      await createGroup.mutateAsync({
        board_user_id: selectedBoardUserId,
        name: 'קבוצה חדשה',
        color: '#579bfc',
        sort_order: groups.length + 1,
      })
    } catch {
      toast.error('שגיאה ביצירת קבוצה')
    }
  }

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
    setPage(1)
  }

  const renderTaskRow = (task: TaskWithRelations, color: string) => (
    <div
      key={task.id}
      className="grid grid-cols-[minmax(150px,1fr)_90px_100px_120px_90px_75px_50px] border-b border-gray-100 hover:bg-blue-50/30 transition-colors group"
      style={{ borderRight: `4px solid ${color}` }}
    >
      {/* משימה */}
      <div className="px-4 py-2 flex items-center min-w-0">
        <span className="text-sm truncate">{task.title}</span>
      </div>

      {/* מבצע המשימה */}
      <div className="px-2 py-1.5 flex items-center justify-center border-r border-gray-100">
        <AssigneeCell
          assigneeName={task.assignee_name}
          members={members}
          onChange={(id) => handleUpdateField(task.id, 'assignee_id', id)}
        />
      </div>

      {/* לקוח */}
      <div className="px-2 py-1.5 flex items-center justify-center border-r border-gray-100">
        <ClientCell
          clientName={task.client_name}
          clients={clients}
          onChange={(id) => handleUpdateField(task.id, 'client_id', id)}
        />
      </div>

      {/* סטטוס */}
      <div className="px-1 py-1.5 flex items-center justify-center border-r border-gray-100">
        <StatusCell
          statusLabelId={task.status_label_id}
          statusName={task.status}
          statusColor={task.status_color}
          labels={statusLabels}
          onChange={(labelId) => handleUpdateField(task.id, 'status_label_id', labelId)}
        />
      </div>

      {/* תעדוף משימה */}
      <div className="px-1 py-1.5 flex items-center justify-center border-r border-gray-100">
        <PriorityCell
          priorityLabelId={task.priority_label_id}
          priorityName={task.priority}
          priorityColor={task.priority_color}
          labels={priorityLabels}
          onChange={(labelId) => handleUpdateField(task.id, 'priority_label_id', labelId)}
        />
      </div>

      {/* דדליין */}
      <div className="px-2 py-1.5 flex items-center justify-center border-r border-gray-100">
        <DueDateCell
          value={task.due_date}
          onChange={(v) => handleUpdateField(task.id, 'due_date', v)}
        />
      </div>

      {/* Files */}
      <div className="px-2 py-1.5 flex items-center justify-center border-r border-gray-100">
        <Paperclip className="w-3.5 h-3.5 text-gray-300" />
      </div>
    </div>
  )

  const renderQuickAddRow = (groupId: string, color: string) => {
    if (quickAddGroupId !== groupId) {
      return (
        <button
          onClick={() => setQuickAddGroupId(groupId)}
          className="w-full flex items-center gap-1 px-4 py-2 text-sm text-muted-foreground hover:bg-gray-50 transition-colors border-b border-gray-100"
          style={{ borderRight: `4px solid ${color}` }}
        >
          <Plus className="w-3.5 h-3.5" />
          הוסף משימה
        </button>
      )
    }
    return (
      <div
        className="flex items-center gap-2 px-4 py-2 border-b border-gray-100"
        style={{ borderRight: `4px solid ${color}` }}
      >
        <input
          autoFocus
          type="text"
          placeholder="שם המשימה..."
          value={quickAddTitle}
          onChange={(e) => setQuickAddTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleQuickAdd(groupId)
            if (e.key === 'Escape') {
              setQuickAddGroupId(null)
              setQuickAddTitle('')
            }
          }}
          className="flex-1 text-sm px-2 py-1 border border-gray-200 rounded focus:outline-none focus:border-blue-400"
        />
        <Button
          size="sm"
          onClick={() => handleQuickAdd(groupId)}
          className="bg-brand-primary hover:bg-brand-primary-light text-white text-xs h-7 px-3"
          disabled={createTask.isPending}
        >
          הוסף
        </Button>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold">
            {boardName ? `המשימות של ${boardName}` : 'המשימות שלי'}
          </h1>
          {totalCount > 0 && (
            <span className="text-sm text-muted-foreground">
              {totalCount} משימות
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleAddGroup}
          >
            <Plus className="w-4 h-4 ml-1" />
            קבוצה חדשה
          </Button>
          <Button
            onClick={() => {
              setDialogGroupId(null)
              setDialogOpen(true)
            }}
            className="bg-brand-primary hover:bg-brand-primary-light text-white gap-2"
          >
            <Plus className="w-4 h-4" />
            משימה חדשה
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap px-6">
        <div className="relative max-w-[240px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="חיפוש..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="pr-9 h-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <Select
            value={filterClient}
            onValueChange={(v) => {
              setFilterClient(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 text-sm min-w-[130px]">
              <SelectValue placeholder="לקוח" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל הלקוחות</SelectItem>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filterStatus}
            onValueChange={(v) => {
              setFilterStatus(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 text-sm min-w-[130px]">
              <SelectValue placeholder="סטטוס" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל הסטטוסים</SelectItem>
              {statusLabels.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-sm inline-block"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filterPriority}
            onValueChange={(v) => {
              setFilterPriority(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 text-sm min-w-[110px]">
              <SelectValue placeholder="עדיפות" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל העדיפויות</SelectItem>
              {priorityLabels.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-sm inline-block"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Spreadsheet Table — Full Width */}
      <div className="flex-1 overflow-x-auto bg-white border-t border-gray-200">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-lg mb-2">
              {search || filterClient !== 'all' || filterStatus !== 'all' || filterPriority !== 'all'
                ? 'לא נמצאו משימות'
                : 'אין משימות עדיין'}
            </p>
            <p className="text-sm">
              {search || filterClient !== 'all' || filterStatus !== 'all' || filterPriority !== 'all'
                ? 'נסה לשנות את המסננים'
                : 'לחץ על "משימה חדשה" כדי להתחיל'}
            </p>
          </div>
        ) : (
          <div>
            {/* Column Headers */}
            <div className="grid grid-cols-[minmax(150px,1fr)_90px_100px_120px_90px_75px_50px] border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
              <button
                onClick={() => toggleSort('title')}
                className="flex items-center gap-1 px-4 py-2.5 text-sm font-semibold text-gray-600 text-right hover:bg-gray-100"
              >
                משימה
                {sortField === 'title' && <ArrowUpDown className="w-3 h-3" />}
              </button>
              <div className="px-3 py-2.5 text-sm font-semibold text-gray-600 text-center">
                מבצע המשימה
              </div>
              <div className="px-3 py-2.5 text-sm font-semibold text-gray-600 text-center">
                לקוח
              </div>
              <button
                onClick={() => toggleSort('status')}
                className="flex items-center justify-center gap-1 px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100"
              >
                סטטוס
                {sortField === 'status' && <ArrowUpDown className="w-3 h-3" />}
              </button>
              <button
                onClick={() => toggleSort('priority')}
                className="flex items-center justify-center gap-1 px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100"
              >
                תעדוף משימה
                {sortField === 'priority' && <ArrowUpDown className="w-3 h-3" />}
              </button>
              <button
                onClick={() => toggleSort('due_date')}
                className="flex items-center justify-center gap-1 px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100"
              >
                דדליין
                {sortField === 'due_date' && <ArrowUpDown className="w-3 h-3" />}
              </button>
              <div className="px-2 py-2.5 text-sm font-semibold text-gray-600 text-center">
                Files
              </div>
            </div>

            {/* Grouped Rows */}
            {groups.map((group) => {
              const groupTasks = grouped[group.id] ?? []
              const isCollapsed = group.is_collapsed

              return (
                <div key={group.id}>
                  {/* Group Header */}
                  <button
                    onClick={() => toggleGroupCollapse(group.id)}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 transition-colors"
                    style={{ borderRight: `4px solid ${group.color}` }}
                  >
                    {isCollapsed ? (
                      <ChevronLeft className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    )}
                    <span className="text-sm font-bold" style={{ color: group.color }}>
                      {group.name}
                    </span>
                    <span className="text-xs text-gray-400 mr-1">
                      {groupTasks.length} משימות
                    </span>
                  </button>

                  {/* Task Rows */}
                  {!isCollapsed && (
                    <>
                      {groupTasks.map((task) => renderTaskRow(task, group.color))}
                      {renderQuickAddRow(group.id, group.color)}
                    </>
                  )}
                </div>
              )
            })}

            {/* Ungrouped tasks */}
            {(grouped['__ungrouped__']?.length ?? 0) > 0 && (
              <div>
                <div
                  className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50"
                  style={{ borderRight: '4px solid #c4c4c4' }}
                >
                  <span className="text-sm font-bold text-gray-400">ללא קבוצה</span>
                  <span className="text-xs text-gray-400 mr-1">
                    {grouped['__ungrouped__'].length} משימות
                  </span>
                </div>
                {grouped['__ungrouped__'].map((task) => renderTaskRow(task, '#c4c4c4'))}
                {renderQuickAddRow('__ungrouped__', '#c4c4c4')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4 px-6">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            הקודם
          </Button>
          <span className="text-sm text-muted-foreground">
            עמוד {page} מתוך {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            הבא
          </Button>
        </div>
      )}

      {/* Create Task Dialog */}
      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={members}
        clients={clients}
        statusLabels={statusLabels}
        priorityLabels={priorityLabels}
        defaultStatusLabelId={defaultStatusLabelId}
        defaultPriorityLabelId={defaultPriorityLabelId}
        defaultAssigneeId={selectedBoardUserId ?? undefined}
        defaultGroupId={dialogGroupId}
        onSubmit={handleCreate}
        isLoading={createTask.isPending}
      />
    </div>
  )
}
