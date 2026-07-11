import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { LayoutList, SquareKanban, X } from 'lucide-react'
import { useBoardData } from '@/hooks/useBoardData'
import { useStatuses } from '@/hooks/useLabels'
import { useActiveMembers } from '@/hooks/useTeam'
import { useClients } from '@/hooks/useClients'
import { useBoardMutations } from '@/hooks/useBoards'
import TableView from '@/components/board/TableView'
import KanbanView from '@/components/board/KanbanView'
import { EMPTY_FILTERS, type BoardFilters } from '@/lib/boardFilters'
import TaskPanel from '@/components/board/TaskPanel'
import UserAvatar from '@/components/common/UserAvatar'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

type ViewMode = 'table' | 'kanban'

export default function BoardPage() {
  const { boardId } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data, isLoading, isError } = useBoardData(boardId)
  const { update: updateBoard } = useBoardMutations()
  const { data: statuses = [] } = useStatuses()
  const { data: members = [] } = useActiveMembers()
  const { data: clients = [] } = useClients()

  const [view, setView] = useState<ViewMode>(() =>
    (localStorage.getItem(`ut-view:${boardId}`) as ViewMode) || 'table'
  )
  const [filters, setFilters] = useState<BoardFilters>(EMPTY_FILTERS)
  const [nameDraft, setNameDraft] = useState<string | null>(null)

  useEffect(() => {
    setFilters(EMPTY_FILTERS)
    setNameDraft(null)
    setView((localStorage.getItem(`ut-view:${boardId}`) as ViewMode) || 'table')
  }, [boardId])

  const switchView = (v: ViewMode) => {
    setView(v)
    localStorage.setItem(`ut-view:${boardId}`, v)
  }

  const openTaskId = searchParams.get('task')
  const openTask = useMemo(
    () => data?.tasks.find((t) => t.id === openTaskId) ?? null,
    [data?.tasks, openTaskId]
  )
  const openTaskGroup = openTask ? data?.groups.find((g) => g.id === openTask.group_id) : undefined

  const setOpenTask = (taskId: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (taskId) next.set('task', taskId)
      else next.delete('task')
      return next
    }, { replace: true })
  }

  // Board deleted/archived while viewing → go home.
  useEffect(() => {
    if (isError) navigate('/', { replace: true })
  }, [isError, navigate])

  if (isLoading || !data) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-8 w-full max-w-2xl" />
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    )
  }

  const commitName = () => {
    if (nameDraft !== null) {
      const trimmed = nameDraft.trim()
      if (trimmed && trimmed !== data.board.name) {
        updateBoard.mutate({ id: data.board.id, name: trimmed })
      }
      setNameDraft(null)
    }
  }

  const hasFilters = !!(filters.search || filters.memberId || filters.statusId || filters.clientId)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* board header */}
      <div className="flex flex-wrap items-center gap-3 px-6 pb-1 pt-5">
        <span className="h-5 w-5 flex-shrink-0 rounded-md" style={{ backgroundColor: data.board.color }} />
        {nameDraft !== null ? (
          <Input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName()
              if (e.key === 'Escape') setNameDraft(null)
            }}
            className="h-9 w-72 text-xl font-extrabold"
          />
        ) : (
          <button
            onDoubleClick={() => setNameDraft(data.board.name)}
            title="לחיצה כפולה לשינוי שם"
            className="truncate text-xl font-extrabold"
          >
            {data.board.name}
          </button>
        )}
        <span className="text-sm text-muted-foreground">{data.tasks.length} משימות</span>

        {/* view switcher */}
        <div className="mr-auto flex rounded-lg border border-border bg-card p-0.5">
          <button
            onClick={() => switchView('table')}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
              view === 'table' ? 'bg-brand-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <LayoutList className="h-4 w-4" /> טבלה
          </button>
          <button
            onClick={() => switchView('kanban')}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
              view === 'kanban' ? 'bg-brand-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <SquareKanban className="h-4 w-4" /> קנבן
          </button>
        </div>
      </div>

      {/* filters bar */}
      <div className="flex flex-wrap items-center gap-2 px-6 py-2">
        <Input
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          placeholder="סינון לפי טקסט..."
          className="h-8 w-48 text-sm"
        />
        {/* member avatars */}
        <div className="flex items-center -space-x-1 space-x-reverse">
          {members.slice(0, 8).map((m) => (
            <button
              key={m.id}
              onClick={() => setFilters((f) => ({ ...f, memberId: f.memberId === m.id ? null : m.id }))}
              title={m.full_name}
              className={cn(
                'rounded-full ring-2 ring-background transition-transform hover:z-10 hover:scale-110',
                filters.memberId === m.id && 'z-10 scale-110 ring-brand-accent'
              )}
            >
              <UserAvatar user={m} size="sm" />
            </button>
          ))}
        </div>
        <Select
          value={filters.statusId ?? 'all'}
          onValueChange={(v) => setFilters((f) => ({ ...f, statusId: v === 'all' ? null : v }))}
        >
          <SelectTrigger className="h-8 w-36 text-sm">
            <SelectValue>
              {filters.statusId ? statuses.find((s) => s.id === filters.statusId)?.name : 'כל הסטטוסים'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הסטטוסים</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.clientId ?? 'all'}
          onValueChange={(v) => setFilters((f) => ({ ...f, clientId: v === 'all' ? null : v }))}
        >
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue>
              {filters.clientId ? clients.find((c) => c.id === filters.clientId)?.name : 'כל הלקוחות'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הלקוחות</SelectItem>
            {clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <button
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" /> ניקוי סינון
          </button>
        )}
      </div>

      {/* view */}
      {view === 'table' ? (
        <TableView data={data} filters={filters} onOpenTask={(id) => setOpenTask(id)} />
      ) : (
        <KanbanView data={data} filters={filters} onOpenTask={(id) => setOpenTask(id)} />
      )}

      {/* task panel */}
      <TaskPanel task={openTask} groupName={openTaskGroup?.name} onClose={() => setOpenTask(null)} />
    </div>
  )
}
