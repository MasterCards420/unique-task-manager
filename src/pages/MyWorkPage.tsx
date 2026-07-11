import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, CheckCircle2, Flame, Sunrise } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { useMyWork, type MyWorkTask } from '@/hooks/useMyWork'
import { useStatuses, usePriorities } from '@/hooks/useLabels'
import { LabelPillCell } from '@/components/board/cells'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface Bucket {
  key: string
  title: string
  color: string
  tasks: MyWorkTask[]
}

export default function MyWorkPage() {
  const { profile } = useAuth()
  const { data: tasks, isLoading } = useMyWork()
  const { data: statuses = [] } = useStatuses()
  const { data: priorities = [] } = usePriorities()
  const qc = useQueryClient()

  const statusById = useMemo(() => new Map(statuses.map((s) => [s.id, s])), [statuses])
  const priorityById = useMemo(() => new Map(priorities.map((p) => [p.id, p])), [priorities])

  const changeStatus = useMutation({
    mutationFn: async ({ id, status_id }: { id: string; status_id: string }) => {
      const { error } = await supabase.from('tasks').update({ status_id }).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, status_id }) => {
      await qc.cancelQueries({ queryKey: ['my-work'] })
      qc.setQueriesData<MyWorkTask[]>({ queryKey: ['my-work'] }, (old) =>
        old?.map((t) => (t.id === id ? { ...t, status_id } : t)))
    },
    onSettled: (_d, _e, { id }) => {
      qc.invalidateQueries({ queryKey: ['my-work'] })
      const task = tasks?.find((t) => t.id === id)
      if (task) qc.invalidateQueries({ queryKey: ['board', task.board_id] })
    },
  })

  const open = useMemo(
    () => (tasks ?? []).filter((t) => !statusById.get(t.status_id)?.is_done),
    [tasks, statusById]
  )

  const buckets = useMemo<Bucket[]>(() => {
    const b: Record<string, MyWorkTask[]> = { overdue: [], today: [], week: [], later: [], none: [] }
    for (const t of open) {
      if (!t.due_date) { b.none.push(t); continue }
      const diff = differenceInCalendarDays(parseISO(t.due_date), new Date())
      if (diff < 0) b.overdue.push(t)
      else if (diff === 0) b.today.push(t)
      else if (diff <= 7) b.week.push(t)
      else b.later.push(t)
    }
    return [
      { key: 'overdue', title: 'באיחור', color: '#e2445c', tasks: b.overdue },
      { key: 'today', title: 'היום', color: '#fdab3d', tasks: b.today },
      { key: 'week', title: 'השבוע', color: '#579bfc', tasks: b.week },
      { key: 'later', title: 'בהמשך', color: '#00c875', tasks: b.later },
      { key: 'none', title: 'ללא תאריך', color: '#797e93', tasks: b.none },
    ].filter((x) => x.tasks.length > 0)
  }, [open])

  const doneThisWeek = useMemo(
    () => (tasks ?? []).filter((t) => {
      if (!t.completed_at) return false
      return differenceInCalendarDays(new Date(), parseISO(t.completed_at)) <= 7
    }).length,
    [tasks]
  )

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'בוקר טוב' : hour < 18 ? 'צהריים טובים' : 'ערב טוב'
  const firstName = profile?.full_name.split(' ')[0] ?? ''

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">{greeting}, {firstName} <span className="inline-block">👋</span></h1>
          <p className="mt-1 text-sm text-muted-foreground">העבודה שלך מכל הלוחות, במקום אחד</p>
        </div>
      </div>

      {/* stats strip */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<Flame className="h-4 w-4" />} label="באיחור" value={buckets.find((b) => b.key === 'overdue')?.tasks.length ?? 0} tone="danger" />
        <StatCard icon={<Sunrise className="h-4 w-4" />} label="להיום" value={buckets.find((b) => b.key === 'today')?.tasks.length ?? 0} tone="warning" />
        <StatCard icon={<CalendarDays className="h-4 w-4" />} label="פתוחות סה״כ" value={open.length} tone="info" />
        <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="הושלמו השבוע" value={doneThisWeek} tone="success" />
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      )}

      {!isLoading && open.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="text-4xl">🏝️</p>
          <p className="mt-3 font-bold">הכל נקי!</p>
          <p className="mt-1 text-sm text-muted-foreground">
            אין משימות פתוחות על שמך. אפשר לנוח — או לחטוף משימה מלוח של מישהו אחר 😉
          </p>
        </div>
      )}

      <div className="space-y-7">
        {buckets.map((bucket) => (
          <section key={bucket.key}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold" style={{ color: bucket.color }}>
              {bucket.title}
              <span className="text-xs font-normal text-muted-foreground">{bucket.tasks.length}</span>
            </h2>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {bucket.tasks.map((task) => (
                <div
                  key={task.id}
                  className="grid grid-cols-[minmax(200px,1fr)_130px_110px_90px] items-center border-b border-border/70 last:border-b-0 hover:bg-brand-info/[0.04]"
                  style={{ borderRight: `3px solid ${task.boards.color}` }}
                >
                  <Link to={`/boards/${task.board_id}?task=${task.id}`} className="min-w-0 px-4 py-2.5">
                    <p className="truncate text-sm font-medium">{task.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: task.boards.color }} />
                      {task.boards.name}
                    </p>
                  </Link>
                  <div className="h-8 overflow-hidden rounded-md border-x border-border/40">
                    <LabelPillCell
                      value={statusById.get(task.status_id)}
                      options={statuses}
                      celebrate
                      onChange={(status_id) => changeStatus.mutate({ id: task.id, status_id })}
                    />
                  </div>
                  <div className="px-2 text-center text-xs" style={{ color: priorityById.get(task.priority_id)?.color }}>
                    {priorityById.get(task.priority_id)?.name}
                  </div>
                  <div className={cn(
                    'px-2 text-center text-xs',
                    bucket.key === 'overdue' && 'font-bold text-brand-danger',
                    bucket.key === 'today' && 'font-bold text-brand-warning'
                  )} dir="ltr">
                    {task.due_date ? format(parseISO(task.due_date), 'd MMM', { locale: he }) : '—'}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, tone }: {
  icon: React.ReactNode
  label: string
  value: number
  tone: 'danger' | 'warning' | 'info' | 'success'
}) {
  const colors = {
    danger: 'text-brand-danger bg-brand-danger/10',
    warning: 'text-brand-warning bg-brand-warning/10',
    info: 'text-brand-info bg-brand-info/10',
    success: 'text-brand-success bg-brand-success/10',
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', colors[tone])}>{icon}</span>
      <div>
        <p className="text-lg font-extrabold leading-none">{value}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{label}</p>
      </div>
    </div>
  )
}
