import { useState } from 'react'
import { format, isPast, isToday, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'
import { CalendarDays, Check, Plus, X, UserRound } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import UserAvatar from '@/components/common/UserAvatar'
import { useClientMutations } from '@/hooks/useClients'
import { cn } from '@/lib/utils'
import type { Client, Priority, Profile, Status } from '@/types'

/* ─── Status / Priority pill ─────────────────────────────────────────────── */

export function LabelPillCell({
  value,
  options,
  onChange,
  celebrate = false,
}: {
  value: Status | Priority | undefined
  options: (Status | Priority)[]
  onChange: (id: string) => void
  /** Pop animation when picking a done-status. */
  celebrate?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [popped, setPopped] = useState(false)

  const pick = (opt: Status | Priority) => {
    onChange(opt.id)
    setOpen(false)
    if (celebrate && 'is_done' in opt && opt.is_done) {
      setPopped(true)
      setTimeout(() => setPopped(false), 400)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            className={cn(
              'pill-press h-full w-full truncate px-2 text-xs font-medium text-white transition-opacity hover:opacity-90',
              popped && 'done-pop'
            )}
            style={{ backgroundColor: value?.color ?? '#c4c4c4' }}
          />
        }
      >
        {value?.name ?? '—'}
      </PopoverTrigger>
      <PopoverContent className="w-44 p-1.5" dir="rtl">
        <div className="space-y-1">
          {options.map((opt) => (
            <button
              key={opt.id}
              onClick={() => pick(opt)}
              className="flex w-full items-center justify-center rounded px-2 py-1.5 text-xs font-medium text-white transition-transform hover:scale-[1.02]"
              style={{ backgroundColor: opt.color }}
            >
              {opt.name}
              {value?.id === opt.id && <Check className="mr-1 h-3 w-3" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/* ─── Assignee ────────────────────────────────────────────────────────────── */

export function AssigneeCell({
  assignee,
  members,
  onChange,
}: {
  assignee: Profile | undefined
  members: Profile[]
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const filtered = members.filter((m) => m.full_name.includes(search.trim()))

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch('') }}>
      <PopoverTrigger
        render={<button className="group/cell flex h-full w-full items-center justify-center" title={assignee?.full_name} />}
      >
        {assignee ? (
          <UserAvatar user={assignee} size="sm" />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground/40 transition-colors group-hover/cell:border-brand-primary group-hover/cell:text-brand-primary">
            <UserRound className="h-3.5 w-3.5" />
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2" dir="rtl">
        <Input
          autoFocus
          placeholder="חיפוש חבר צוות..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-2 h-8 text-sm"
        />
        <div className="max-h-56 space-y-0.5 overflow-y-auto">
          {assignee && (
            <button
              onClick={() => { onChange(null); setOpen(false) }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
            >
              <X className="h-4 w-4" /> הסרת שיוך
            </button>
          )}
          {filtered.map((m) => (
            <button
              key={m.id}
              onClick={() => { onChange(m.id); setOpen(false) }}
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-secondary',
                assignee?.id === m.id && 'bg-secondary'
              )}
            >
              <UserAvatar user={m} size="sm" />
              <span className="truncate">{m.full_name}</span>
              {assignee?.id === m.id && <Check className="mr-auto h-4 w-4 text-brand-primary" />}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">לא נמצא</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/* ─── Client ──────────────────────────────────────────────────────────────── */

export function ClientCell({
  client,
  clients,
  onChange,
}: {
  client: Client | undefined
  clients: Client[]
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { create } = useClientMutations()
  const q = search.trim()
  const filtered = clients.filter((c) => c.name.includes(q))
  const exactExists = clients.some((c) => c.name === q)

  const createAndPick = async () => {
    if (!q) return
    const created = await create.mutateAsync({ name: q })
    onChange(created.id)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch('') }}>
      <PopoverTrigger
        render={<button className="h-full w-full truncate px-2 text-xs transition-colors hover:bg-secondary/60" />}
      >
        {client ? (
          <span className="font-medium text-foreground">{client.name}</span>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-60 p-2" dir="rtl">
        <Input
          autoFocus
          placeholder="חיפוש או הוספת לקוח..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-2 h-8 text-sm"
        />
        <div className="max-h-56 space-y-0.5 overflow-y-auto">
          {client && (
            <button
              onClick={() => { onChange(null); setOpen(false) }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
            >
              <X className="h-4 w-4" /> ללא לקוח
            </button>
          )}
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => { onChange(c.id); setOpen(false) }}
              className={cn(
                'flex w-full items-center rounded px-2 py-1.5 text-right text-sm hover:bg-secondary',
                client?.id === c.id && 'bg-secondary'
              )}
            >
              <span className="truncate">{c.name}</span>
              {client?.id === c.id && <Check className="mr-auto h-4 w-4 text-brand-primary" />}
            </button>
          ))}
          {q.length > 1 && !exactExists && (
            <button
              onClick={createAndPick}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-brand-primary hover:bg-secondary"
            >
              <Plus className="h-4 w-4" /> הוספת "{q}" כלקוח חדש
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/* ─── Due date ────────────────────────────────────────────────────────────── */

export function DueDateCell({
  value,
  isDone,
  onChange,
}: {
  value: string | null
  isDone: boolean
  onChange: (v: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const date = value ? parseISO(value) : undefined
  const overdue = !!date && !isDone && isPast(date) && !isToday(date)
  const today = !!date && isToday(date)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            className={cn(
              'flex h-full w-full items-center justify-center gap-1 px-2 text-xs transition-colors hover:bg-secondary/60',
              overdue ? 'font-bold text-brand-danger' : today ? 'font-bold text-brand-warning' : 'text-foreground/80'
            )}
          />
        }
      >
        {date ? (
          <span dir="ltr">{format(date, 'd MMM', { locale: he })}</span>
        ) : (
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground/40" />
        )}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" dir="rtl">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            onChange(d ? format(d, 'yyyy-MM-dd') : null)
            setOpen(false)
          }}
          locale={he}
          dir="rtl"
        />
        {value && (
          <button
            onClick={() => { onChange(null); setOpen(false) }}
            className="mt-1 flex w-full items-center justify-center gap-1 rounded px-2 py-1.5 text-xs text-muted-foreground hover:bg-secondary"
          >
            <X className="h-3.5 w-3.5" /> ניקוי תאריך
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
