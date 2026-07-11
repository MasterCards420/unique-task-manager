import { useMemo, useState } from 'react'
import { Archive, ArchiveRestore, LayoutGrid, Search, Trash2 } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import type { Board, Task } from '@/types'

interface ArchivedTask extends Task {
  boards: { name: string; color: string }
}

export default function ArchivePage() {
  const { isAdmin, profile } = useAuth()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')

  const { data: tasks, isLoading } = useQuery({
    queryKey: ['archive', 'tasks'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, boards!inner(name, color)')
        .eq('is_archived', true)
        .order('archived_at', { ascending: false })
        .limit(300)
      if (error) throw error
      return data as ArchivedTask[]
    },
    enabled: !!profile?.is_active,
  })

  const { data: archivedBoards } = useQuery({
    queryKey: ['archive', 'boards'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('boards')
        .select('*')
        .eq('is_archived', true)
        .order('updated_at', { ascending: false })
      if (error) throw error
      return data as Board[]
    },
    enabled: !!profile?.is_active,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['archive'] })
    qc.invalidateQueries({ queryKey: ['boards'] })
    qc.invalidateQueries({ queryKey: ['board'] })
    qc.invalidateQueries({ queryKey: ['my-work'] })
  }

  const restoreTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').update({ is_archived: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { invalidate(); toast.success('המשימה שוחזרה') },
    onError: () => toast.error('השחזור נכשל'),
  })

  const deleteTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { invalidate(); toast.success('המשימה נמחקה לצמיתות') },
    onError: () => toast.error('המחיקה נכשלה'),
  })

  const restoreBoard = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('boards').update({ is_archived: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { invalidate(); toast.success('הלוח שוחזר') },
    onError: () => toast.error('השחזור נכשל'),
  })

  const filtered = useMemo(() => {
    const q = search.trim()
    if (!q) return tasks ?? []
    return (tasks ?? []).filter((t) => t.title.includes(q) || t.boards.name.includes(q))
  }, [tasks, search])

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Archive className="h-6 w-6 text-brand-primary" />
        <h1 className="text-2xl font-extrabold">ארכיון</h1>
        <div className="relative mr-auto">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="חיפוש בארכיון..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-56 pr-9 text-sm"
          />
        </div>
      </div>

      {/* Archived boards */}
      {(archivedBoards?.length ?? 0) > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 text-sm font-bold text-muted-foreground">לוחות בארכיון</h2>
          <div className="flex flex-wrap gap-2">
            {archivedBoards!.map((b) => (
              <div key={b.id} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
                <LayoutGrid className="h-4 w-4" style={{ color: b.color }} />
                <span className="text-sm font-medium">{b.name}</span>
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => restoreBoard.mutate(b.id)}>
                  <ArchiveRestore className="h-3.5 w-3.5" /> שחזור
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Archived tasks */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          {search ? 'לא נמצאו משימות תואמות' : 'הארכיון ריק — משימות שתארכבו יופיעו כאן'}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 border-b border-border/70 px-4 py-2.5 last:border-b-0"
              style={{ borderRight: `3px solid ${task.boards.color}` }}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{task.title}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {task.boards.name}
                  {task.archived_at && <> · אורכב {format(parseISO(task.archived_at), 'd.M.yy')}</>}
                </p>
              </div>
              <Badge variant="secondary" className="text-[10px]">בארכיון</Badge>
              <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={() => restoreTask.mutate(task.id)}>
                <ArchiveRestore className="h-3.5 w-3.5" /> שחזור
              </Button>
              {isAdmin && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 text-xs text-destructive hover:text-destructive"
                  onClick={() => {
                    if (window.confirm(`למחוק לצמיתות את "${task.title}"? אין דרך חזרה.`)) {
                      deleteTask.mutate(task.id)
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> מחיקה
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
