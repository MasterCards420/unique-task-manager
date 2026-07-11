import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, ChevronLeft, GripVertical, MessageSquareText, Plus, Trash2, Palette, Check } from 'lucide-react'
import { toast } from 'sonner'
import { useTaskMutations, useGroupMutations } from '@/hooks/useBoardData'
import { useStatuses, usePriorities } from '@/hooks/useLabels'
import { useActiveMembers } from '@/hooks/useTeam'
import { useClients } from '@/hooks/useClients'
import { positionAtIndex } from '@/lib/positions'
import { GROUP_COLORS } from '@/lib/constants'
import { LabelPillCell, AssigneeCell, ClientCell, DueDateCell } from './cells'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { BoardData, BoardGroup, Client, Priority, Profile, Status, Task } from '@/types'

const GRID = 'grid grid-cols-[28px_minmax(260px,1fr)_90px_150px_130px_110px_100px] items-stretch'

export interface BoardFilters {
  search: string
  memberId: string | null
  statusId: string | null
  clientId: string | null
}

export function applyFilters(tasks: Task[], f: BoardFilters): Task[] {
  return tasks.filter((t) =>
    (!f.search || t.title.includes(f.search)) &&
    (!f.memberId || t.assignee_id === f.memberId) &&
    (!f.statusId || t.status_id === f.statusId) &&
    (!f.clientId || t.client_id === f.clientId)
  )
}

function useCollapsed(boardId: string) {
  const key = `ut-collapsed:${boardId}`
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as string[])
    } catch {
      return new Set()
    }
  })
  const toggle = (groupId: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(groupId)) next.delete(groupId)
      else next.add(groupId)
      localStorage.setItem(key, JSON.stringify([...next]))
      return next
    })
  }
  return { collapsed, toggle }
}

export default function TableView({
  data,
  filters,
  onOpenTask,
}: {
  data: BoardData
  filters: BoardFilters
  onOpenTask: (taskId: string) => void
}) {
  const boardId = data.board.id
  const { updateTask, createTask } = useTaskMutations(boardId)
  const { createGroup, updateGroup, deleteGroup } = useGroupMutations(boardId)
  const { data: statuses = [] } = useStatuses()
  const { data: priorities = [] } = usePriorities()
  const { data: members = [] } = useActiveMembers()
  const { data: clients = [] } = useClients()
  const { collapsed, toggle } = useCollapsed(boardId)

  const hasFilters = !!(filters.search || filters.memberId || filters.statusId || filters.clientId)

  const statusById = useMemo(() => new Map(statuses.map((s) => [s.id, s])), [statuses])
  const priorityById = useMemo(() => new Map(priorities.map((p) => [p.id, p])), [priorities])
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])

  const groups = data.groups
  const visibleTasks = useMemo(() => applyFilters(data.tasks, filters), [data.tasks, filters])
  const tasksByGroup = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const g of groups) map.set(g.id, [])
    for (const t of visibleTasks) map.get(t.group_id)?.push(t)
    for (const list of map.values()) list.sort((a, b) => a.position - b.position)
    return map
  }, [groups, visibleTasks])

  const defaults = {
    status_id: statuses.find((s) => s.is_default)?.id ?? statuses[0]?.id,
    priority_id: priorities.find((p) => p.is_default)?.id ?? priorities[0]?.id,
  }

  /* ── drag & drop ── */
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [active, setActive] = useState<{ type: 'task' | 'group'; id: string } | null>(null)

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id)
    setActive(id.startsWith('group:') ? { type: 'group', id: id.slice(6) } : { type: 'task', id })
  }

  const onDragEnd = (e: DragEndEvent) => {
    setActive(null)
    const { active: a, over } = e
    if (!over) return
    const activeId = String(a.id)
    const overId = String(over.id)
    if (activeId === overId) return

    // Group reorder
    if (activeId.startsWith('group:')) {
      if (!overId.startsWith('group:') && !overId.startsWith('drop:')) return
      const gid = activeId.slice(6)
      const overGid = overId.startsWith('group:') ? overId.slice(6) : overId.slice(5)
      if (gid === overGid) return
      const others = groups.filter((g) => g.id !== gid)
      const overIdx = others.findIndex((g) => g.id === overGid)
      if (overIdx === -1) return
      const activeIdx = groups.findIndex((g) => g.id === gid)
      const overIdxInFull = groups.findIndex((g) => g.id === overGid)
      const insertAt = activeIdx < overIdxInFull ? overIdx + 1 : overIdx
      updateGroup.mutate({ id: gid, position: positionAtIndex(others, insertAt) })
      return
    }

    // Task move
    const task = data.tasks.find((t) => t.id === activeId)
    if (!task) return
    let targetGroupId: string
    let insertAt: number
    if (overId.startsWith('drop:')) {
      targetGroupId = overId.slice(5)
      insertAt = (tasksByGroup.get(targetGroupId) ?? []).filter((t) => t.id !== activeId).length
    } else if (overId.startsWith('group:')) {
      targetGroupId = overId.slice(6)
      insertAt = 0
    } else {
      const overTask = data.tasks.find((t) => t.id === overId)
      if (!overTask) return
      targetGroupId = overTask.group_id
      const list = (tasksByGroup.get(targetGroupId) ?? []).filter((t) => t.id !== activeId)
      insertAt = list.findIndex((t) => t.id === overId)
      if (insertAt === -1) return
      // Dragging downward within the same group lands after the hovered row.
      if (task.group_id === targetGroupId && task.position < overTask.position) insertAt += 1
    }
    const list = (tasksByGroup.get(targetGroupId) ?? []).filter((t) => t.id !== activeId)
    updateTask.mutate({
      id: activeId,
      group_id: targetGroupId,
      position: positionAtIndex(list, insertAt),
    })
  }

  const activeTask = active?.type === 'task' ? data.tasks.find((t) => t.id === active.id) : null
  const activeGroup = active?.type === 'group' ? groups.find((g) => g.id === active.id) : null

  const addGroup = () => {
    createGroup.mutate({
      name: 'קבוצה חדשה',
      color: GROUP_COLORS[groups.length % GROUP_COLORS.length],
    })
  }

  return (
    <div className="flex-1 overflow-auto px-6 pb-24 pt-2">
      {/* column headers */}
      <div className={cn(GRID, 'sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur')}>
        <div />
        <div className="px-3 py-2 text-xs font-semibold text-muted-foreground">משימה</div>
        <div className="py-2 text-center text-xs font-semibold text-muted-foreground">אחראי</div>
        <div className="py-2 text-center text-xs font-semibold text-muted-foreground">לקוח</div>
        <div className="py-2 text-center text-xs font-semibold text-muted-foreground">סטטוס</div>
        <div className="py-2 text-center text-xs font-semibold text-muted-foreground">עדיפות</div>
        <div className="py-2 text-center text-xs font-semibold text-muted-foreground">דדליין</div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <SortableContext items={groups.map((g) => `group:${g.id}`)} strategy={verticalListSortingStrategy}>
          {groups.map((group) => (
            <GroupSection
              key={group.id}
              group={group}
              groups={groups}
              tasks={tasksByGroup.get(group.id) ?? []}
              isCollapsed={collapsed.has(group.id)}
              onToggle={() => toggle(group.id)}
              dndDisabled={hasFilters}
              statusById={statusById}
              priorityById={priorityById}
              memberById={memberById}
              clientById={clientById}
              members={members}
              clients={clients}
              statuses={statuses}
              priorities={priorities}
              onOpenTask={onOpenTask}
              onUpdateTask={(patch) => updateTask.mutate(patch)}
              onQuickAdd={(title) => {
                if (!defaults.status_id || !defaults.priority_id) return
                createTask.mutate({
                  title,
                  group_id: group.id,
                  status_id: defaults.status_id,
                  priority_id: defaults.priority_id,
                })
              }}
              onRename={(name) => updateGroup.mutate({ id: group.id, name })}
              onRecolor={(color) => updateGroup.mutate({ id: group.id, color })}
              onDelete={(moveTasksTo) =>
                deleteGroup.mutate(
                  { id: group.id, moveTasksTo },
                  { onSuccess: () => toast.success('הקבוצה נמחקה') }
                )
              }
            />
          ))}
        </SortableContext>

        <DragOverlay>
          {activeTask && (
            <div className="drag-overlay rounded-md border border-border bg-card px-4 py-2 text-sm font-medium">
              {activeTask.title}
            </div>
          )}
          {activeGroup && (
            <div className="drag-overlay rounded-md px-4 py-2 text-sm font-bold text-white" style={{ backgroundColor: activeGroup.color }}>
              {activeGroup.name}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <button
        onClick={addGroup}
        className="mt-6 flex items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-2 text-sm text-muted-foreground transition-colors hover:border-brand-primary/40 hover:text-brand-primary"
      >
        <Plus className="h-4 w-4" /> קבוצה חדשה
      </button>

      {hasFilters && (
        <p className="mt-4 text-xs text-muted-foreground">
          גרירה מושבתת בזמן סינון — נקו את הסינון כדי לסדר ידנית.
        </p>
      )}
    </div>
  )
}

/* ─── Group section ──────────────────────────────────────────────────────── */

interface GroupSectionProps {
  group: BoardGroup
  groups: BoardGroup[]
  tasks: Task[]
  isCollapsed: boolean
  onToggle: () => void
  dndDisabled: boolean
  statusById: Map<string, Status>
  priorityById: Map<string, Priority>
  memberById: Map<string, Profile>
  clientById: Map<string, Client>
  members: Profile[]
  clients: Client[]
  statuses: Status[]
  priorities: Priority[]
  onOpenTask: (id: string) => void
  onUpdateTask: (patch: Partial<Task> & { id: string }) => void
  onQuickAdd: (title: string) => void
  onRename: (name: string) => void
  onRecolor: (color: string) => void
  onDelete: (moveTasksTo: string | null) => void
}

function GroupSection(props: GroupSectionProps) {
  const { group, groups, tasks, isCollapsed, onToggle, dndDisabled } = props
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `group:${group.id}`,
    disabled: dndDisabled,
  })
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(group.name)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const commitRename = () => {
    setEditing(false)
    const trimmed = name.trim()
    if (trimmed && trimmed !== group.name) props.onRename(trimmed)
    else setName(group.name)
  }

  const otherGroups = groups.filter((g) => g.id !== group.id)

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('mt-5', isDragging && 'opacity-40')}
    >
      {/* header */}
      <div className="group/header flex items-center gap-1 py-1">
        <button
          {...attributes}
          {...listeners}
          className={cn(
            'cursor-grab rounded p-1 text-muted-foreground/0 transition-colors hover:bg-secondary group-hover/header:text-muted-foreground/60',
            dndDisabled && 'invisible'
          )}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button onClick={onToggle} className="rounded p-0.5 transition-colors hover:bg-secondary" style={{ color: group.color }}>
          {isCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {editing ? (
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') { setName(group.name); setEditing(false) }
            }}
            className="h-7 w-56 text-sm font-bold"
          />
        ) : (
          <button onDoubleClick={() => setEditing(true)} onClick={onToggle} className="text-sm font-bold" style={{ color: group.color }}>
            {group.name}
          </button>
        )}
        <span className="text-xs text-muted-foreground">{tasks.length}</span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<button className="rounded p-1 text-muted-foreground/0 transition-colors hover:bg-secondary group-hover/header:text-muted-foreground/60" />}
          >
            <Palette className="h-3.5 w-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => setEditing(true)}>שינוי שם</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>צבע</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="grid grid-cols-5 gap-1 p-2">
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => props.onRecolor(c)}
                    className="flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110"
                    style={{ backgroundColor: c }}
                  >
                    {group.color === c && <Check className="h-3 w-3 text-white" />}
                  </button>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="ml-2 h-4 w-4" /> מחיקת קבוצה
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* rows */}
      {!isCollapsed && (
        <GroupTaskList {...props} />
      )}
      {isCollapsed && (
        <div className="mr-7 h-1.5 rounded-full" style={{ backgroundColor: `${group.color}55` }} />
      )}

      {/* delete dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>מחיקת "{group.name}"</DialogTitle>
          </DialogHeader>
          {tasks.length > 0 ? (
            otherGroups.length > 0 ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground">יש בקבוצה {tasks.length} משימות. לאן להעביר אותן?</p>
                {otherGroups.map((g) => (
                  <Button
                    key={g.id}
                    variant="outline"
                    className="w-full justify-start gap-2"
                    onClick={() => { props.onDelete(g.id); setDeleteOpen(false) }}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: g.color }} />
                    {g.name}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                זו הקבוצה היחידה בלוח ויש בה משימות — צרו קבוצה נוספת קודם.
              </p>
            )
          ) : (
            <p className="text-sm text-muted-foreground">הקבוצה ריקה ותימחק.</p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>ביטול</Button>
            {tasks.length === 0 && (
              <Button variant="destructive" onClick={() => { props.onDelete(null); setDeleteOpen(false) }}>
                מחיקה
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function GroupTaskList(props: GroupSectionProps) {
  const { group, tasks } = props
  const { setNodeRef } = useDroppable({ id: `drop:${group.id}` })
  const [quickTitle, setQuickTitle] = useState('')

  const submitQuickAdd = () => {
    const t = quickTitle.trim()
    if (!t) return
    props.onQuickAdd(t)
    setQuickTitle('')
  }

  return (
    <div ref={setNodeRef} className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_1px_2px_rgba(22,40,63,0.04)]">
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} {...props} />
        ))}
      </SortableContext>
      {/* quick add */}
      <div className={cn(GRID, 'group/qa')} style={{ borderRight: `3px solid ${group.color}66` }}>
        <div />
        <div className="col-span-6 flex items-center gap-2 px-3 py-1.5">
          <Plus className="h-3.5 w-3.5 text-muted-foreground/50" />
          <input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitQuickAdd()
              if (e.key === 'Escape') setQuickTitle('')
            }}
            placeholder="הוספת משימה — הקלידו ולחצו Enter"
            className="w-full bg-transparent text-sm placeholder:text-muted-foreground/40 focus:outline-none"
          />
        </div>
      </div>
    </div>
  )
}

function TaskRow(props: GroupSectionProps & { task: Task }) {
  const { task, group, dndDisabled } = props
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: dndDisabled,
    data: { groupId: task.group_id },
  })

  const status = props.statusById.get(task.status_id)
  const isDone = !!status?.is_done

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        borderRight: `3px solid ${group.color}`,
      }}
      className={cn(
        GRID,
        'group/row border-b border-border/70 bg-card transition-colors last:border-b-0 hover:bg-brand-info/[0.04]',
        isDragging && 'z-10 opacity-40'
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className={cn(
          'flex cursor-grab items-center justify-center text-muted-foreground/0 transition-colors group-hover/row:text-muted-foreground/50',
          dndDisabled && 'invisible'
        )}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        onClick={() => props.onOpenTask(task.id)}
        className="flex min-w-0 items-center gap-2 px-3 py-2 text-right"
      >
        <span className={cn('truncate text-sm', isDone && 'text-muted-foreground line-through decoration-muted-foreground/50')}>
          {task.title}
        </span>
        {task.description && <MessageSquareText className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/40" />}
      </button>
      <div className="border-r border-border/60">
        <AssigneeCell
          assignee={props.memberById.get(task.assignee_id ?? '')}
          members={props.members}
          onChange={(id) => props.onUpdateTask({ id: task.id, assignee_id: id })}
        />
      </div>
      <div className="border-r border-border/60">
        <ClientCell
          client={props.clientById.get(task.client_id ?? '')}
          clients={props.clients}
          onChange={(id) => props.onUpdateTask({ id: task.id, client_id: id })}
        />
      </div>
      <div className="border-r border-border/60">
        <LabelPillCell
          value={status}
          options={props.statuses}
          celebrate
          onChange={(id) => props.onUpdateTask({ id: task.id, status_id: id })}
        />
      </div>
      <div className="border-r border-border/60">
        <LabelPillCell
          value={props.priorityById.get(task.priority_id)}
          options={props.priorities}
          onChange={(id) => props.onUpdateTask({ id: task.id, priority_id: id })}
        />
      </div>
      <div className="border-r border-border/60">
        <DueDateCell
          value={task.due_date}
          isDone={isDone}
          onChange={(v) => props.onUpdateTask({ id: task.id, due_date: v })}
        />
      </div>
    </div>
  )
}
