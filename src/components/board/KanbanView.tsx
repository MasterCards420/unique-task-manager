import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useDraggable } from '@dnd-kit/core'
import { format, isPast, isToday, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'
import { CalendarDays, Plus } from 'lucide-react'
import { useTaskMutations } from '@/hooks/useBoardData'
import { useStatuses, usePriorities } from '@/hooks/useLabels'
import { useActiveMembers } from '@/hooks/useTeam'
import { useClients } from '@/hooks/useClients'
import UserAvatar from '@/components/common/UserAvatar'
import { applyFilters, type BoardFilters } from '@/lib/boardFilters'
import { cn } from '@/lib/utils'
import type { BoardData, Status, Task } from '@/types'

export default function KanbanView({
  data,
  filters,
  onOpenTask,
}: {
  data: BoardData
  filters: BoardFilters
  onOpenTask: (taskId: string) => void
}) {
  const { updateTask, createTask } = useTaskMutations(data.board.id)
  const { data: statuses = [] } = useStatuses()
  const { data: priorities = [] } = usePriorities()
  const { data: members = [] } = useActiveMembers()
  const { data: clients = [] } = useClients()

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])

  const visibleTasks = useMemo(() => applyFilters(data.tasks, filters), [data.tasks, filters])
  const tasksByStatus = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const s of statuses) map.set(s.id, [])
    for (const t of visibleTasks) map.get(t.status_id)?.push(t)
    for (const list of map.values()) list.sort((a, b) => a.position - b.position)
    return map
  }, [statuses, visibleTasks])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [activeId, setActiveId] = useState<string | null>(null)

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const overId = String(over.id)
    const statusId = overId.startsWith('col:') ? overId.slice(4) : null
    if (!statusId) return
    const task = data.tasks.find((t) => t.id === active.id)
    if (task && task.status_id !== statusId) {
      updateTask.mutate({ id: String(active.id), status_id: statusId })
    }
  }

  const activeTask = activeId ? data.tasks.find((t) => t.id === activeId) : null
  const defaultPriority = priorities.find((p) => p.is_default)?.id ?? priorities[0]?.id
  const firstGroup = data.groups[0]?.id

  return (
    <div className="flex-1 overflow-x-auto overflow-y-hidden px-6 pb-6 pt-3">
      <DndContext
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragEnd={onDragEnd}
      >
        <div className="flex h-full items-start gap-4">
          {statuses.map((status) => (
            <KanbanColumn
              key={status.id}
              status={status}
              tasks={tasksByStatus.get(status.id) ?? []}
              memberById={memberById}
              clientById={clientById}
              onOpenTask={onOpenTask}
              onAdd={(title) => {
                if (!firstGroup || !defaultPriority) return
                createTask.mutate({
                  title,
                  group_id: firstGroup,
                  status_id: status.id,
                  priority_id: defaultPriority,
                })
              }}
            />
          ))}
        </div>
        <DragOverlay>
          {activeTask && (
            <KanbanCard
              task={activeTask}
              memberById={memberById}
              clientById={clientById}
              className="drag-overlay"
            />
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

function KanbanColumn({
  status,
  tasks,
  memberById,
  clientById,
  onOpenTask,
  onAdd,
}: {
  status: Status
  tasks: Task[]
  memberById: Map<string, { full_name: string; color: string }>
  clientById: Map<string, { name: string }>
  onOpenTask: (id: string) => void
  onAdd: (title: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status.id}` })
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')

  const submit = () => {
    const t = title.trim()
    if (t) onAdd(t)
    setTitle('')
    setAdding(false)
  }

  return (
    <div className="flex h-full w-[280px] flex-shrink-0 flex-col">
      <div
        className="flex items-center justify-between rounded-t-lg px-3 py-2 text-sm font-bold text-white"
        style={{ backgroundColor: status.color }}
      >
        <span>{status.name}</span>
        <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs">{tasks.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto rounded-b-lg border border-t-0 border-border bg-secondary/40 p-2 transition-colors',
          isOver && 'bg-brand-info/10 ring-2 ring-inset ring-brand-info/40'
        )}
      >
        {tasks.map((task) => (
          <DraggableKanbanCard
            key={task.id}
            task={task}
            memberById={memberById}
            clientById={clientById}
            onOpen={() => onOpenTask(task.id)}
          />
        ))}
        {adding ? (
          <textarea
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={submit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); submit() }
              if (e.key === 'Escape') { setTitle(''); setAdding(false) }
            }}
            placeholder="שם המשימה..."
            className="resize-none rounded-md border border-border bg-card p-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary"
            rows={2}
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="flex items-center justify-center gap-1 rounded-md py-1.5 text-xs text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> הוספה
          </button>
        )}
      </div>
    </div>
  )
}

function DraggableKanbanCard(props: {
  task: Task
  memberById: Map<string, { full_name: string; color: string }>
  clientById: Map<string, { name: string }>
  onOpen: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: props.task.id })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={cn(isDragging && 'opacity-30')}
      onClick={() => !isDragging && props.onOpen()}
    >
      <KanbanCard {...props} />
    </div>
  )
}

function KanbanCard({
  task,
  memberById,
  clientById,
  className,
}: {
  task: Task
  memberById: Map<string, { full_name: string; color: string }>
  clientById: Map<string, { name: string }>
  className?: string
}) {
  const assignee = task.assignee_id ? memberById.get(task.assignee_id) : undefined
  const client = task.client_id ? clientById.get(task.client_id) : undefined
  const due = task.due_date ? parseISO(task.due_date) : null
  const overdue = !!due && isPast(due) && !isToday(due)

  return (
    <div className={cn('cursor-pointer rounded-md border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md', className)}>
      <p className="text-sm font-medium leading-snug">{task.title}</p>
      {(client || due || assignee) && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
            {client && <span className="truncate rounded bg-secondary px-1.5 py-0.5">{client.name}</span>}
            {due && (
              <span className={cn('flex items-center gap-0.5', overdue && 'font-bold text-brand-danger')} dir="ltr">
                <CalendarDays className="h-3 w-3" />
                {format(due, 'd MMM', { locale: he })}
              </span>
            )}
          </div>
          {assignee && <UserAvatar user={assignee} size="sm" />}
        </div>
      )}
    </div>
  )
}
