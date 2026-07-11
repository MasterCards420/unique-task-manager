import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Board, BoardGroup, BoardData, Task } from '@/types'

/**
 * One live cache entry per board: ['board', boardId] → { board, groups, tasks }.
 * Boards are small (hundreds of rows at most), so we load them whole —
 * that's what makes drag-ordering, grouping and optimistic edits trivial.
 */
export function useBoardData(boardId: string | undefined) {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['board', boardId],
    queryFn: async (): Promise<BoardData> => {
      const [boardRes, groupsRes, tasksRes] = await Promise.all([
        supabase.from('boards').select('*').eq('id', boardId!).single(),
        supabase.from('board_groups').select('*').eq('board_id', boardId!).order('position'),
        supabase.from('tasks').select('*').eq('board_id', boardId!).eq('is_archived', false).order('position'),
      ])
      if (boardRes.error) throw boardRes.error
      if (groupsRes.error) throw groupsRes.error
      if (tasksRes.error) throw tasksRes.error
      return {
        board: boardRes.data as Board,
        groups: groupsRes.data as BoardGroup[],
        tasks: tasksRes.data as Task[],
      }
    },
    enabled: !!boardId && !!profile?.is_active,
  })

  // Live sync: patch the cache surgically; fall back to nothing fancier —
  // events are tiny and idempotent by id.
  useEffect(() => {
    if (!boardId || !profile?.is_active) return

    const patch = (fn: (d: BoardData) => BoardData) =>
      qc.setQueryData<BoardData>(['board', boardId], (old) => (old ? fn(old) : old))

    const channel = supabase
      .channel(`board:${boardId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `board_id=eq.${boardId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Task
            if (row.is_archived) return
            patch((d) => d.tasks.some((t) => t.id === row.id)
              ? d
              : { ...d, tasks: [...d.tasks, row].sort((a, b) => a.position - b.position) })
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as Task
            patch((d) => {
              const exists = d.tasks.some((t) => t.id === row.id)
              const tasks = row.is_archived
                ? d.tasks.filter((t) => t.id !== row.id)
                : exists
                  ? d.tasks.map((t) => (t.id === row.id ? row : t))
                  : [...d.tasks, row]
              return { ...d, tasks: tasks.sort((a, b) => a.position - b.position) }
            })
            qc.invalidateQueries({ queryKey: ['task-details', row.id] })
          } else if (payload.eventType === 'DELETE') {
            const id = (payload.old as { id: string }).id
            patch((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }))
          }
          qc.invalidateQueries({ queryKey: ['my-work'] })
        })
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'board_groups', filter: `board_id=eq.${boardId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as BoardGroup
            patch((d) => d.groups.some((g) => g.id === row.id)
              ? d
              : { ...d, groups: [...d.groups, row].sort((a, b) => a.position - b.position) })
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as BoardGroup
            patch((d) => ({
              ...d,
              groups: d.groups.map((g) => (g.id === row.id ? row : g)).sort((a, b) => a.position - b.position),
            }))
          } else {
            const id = (payload.old as { id: string }).id
            patch((d) => ({ ...d, groups: d.groups.filter((g) => g.id !== id) }))
          }
        })
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'boards', filter: `id=eq.${boardId}` },
        (payload) => {
          patch((d) => ({ ...d, board: payload.new as Board }))
          qc.invalidateQueries({ queryKey: ['boards'] })
        })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [boardId, profile?.is_active, qc])

  return query
}

function useOptimisticBoard(boardId: string | undefined) {
  const qc = useQueryClient()
  return {
    qc,
    async snapshot() {
      await qc.cancelQueries({ queryKey: ['board', boardId] })
      return qc.getQueryData<BoardData>(['board', boardId])
    },
    set(fn: (d: BoardData) => BoardData) {
      qc.setQueryData<BoardData>(['board', boardId], (old) => (old ? fn(old) : old))
    },
    rollback(prev: BoardData | undefined) {
      if (prev) qc.setQueryData(['board', boardId], prev)
    },
  }
}

const fail = () => toast.error('השינוי לא נשמר — נסו שוב')

export function useTaskMutations(boardId: string | undefined) {
  const { user } = useAuth()
  const ob = useOptimisticBoard(boardId)

  /** Single- or multi-field task patch, applied optimistically. */
  const updateTask = useMutation({
    mutationFn: async ({ id, ...patch }: Partial<Task> & { id: string }) => {
      const { error } = await supabase.from('tasks').update(patch).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, ...patch }) => {
      const prev = await ob.snapshot()
      ob.set((d) => ({
        ...d,
        tasks: d.tasks
          .map((t) => (t.id === id ? { ...t, ...patch } : t))
          .filter((t) => !t.is_archived)
          .sort((a, b) => a.position - b.position),
      }))
      return { prev }
    },
    onError: (_e, _v, ctx) => { ob.rollback(ctx?.prev); fail() },
  })

  const createTask = useMutation({
    mutationFn: async (values: Partial<Task> & { title: string; group_id: string; status_id: string; priority_id: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert({ ...values, board_id: boardId, position: 0, created_by: user?.id })
        .select()
        .single()
      if (error) throw error
      return data as Task
    },
    onMutate: async (values) => {
      const prev = await ob.snapshot()
      const tempId = `temp-${crypto.randomUUID()}`
      const groupTasks = prev?.tasks.filter((t) => t.group_id === values.group_id) ?? []
      const position = groupTasks.length ? Math.max(...groupTasks.map((t) => t.position)) + 1024 : 1024
      ob.set((d) => ({
        ...d,
        tasks: [...d.tasks, {
          id: tempId,
          board_id: boardId!,
          description: null,
          assignee_id: null,
          client_id: null,
          due_date: null,
          is_archived: false,
          archived_at: null,
          completed_at: null,
          created_by: user?.id ?? null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...values,
          position,
        } as Task],
      }))
      return { prev, tempId }
    },
    onSuccess: (row, _v, ctx) => {
      ob.set((d) => ({
        ...d,
        tasks: d.tasks.map((t) => (t.id === ctx?.tempId ? row : t)).sort((a, b) => a.position - b.position),
      }))
    },
    onError: (_e, _v, ctx) => { ob.rollback(ctx?.prev); fail() },
  })

  const archiveTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').update({ is_archived: true }).eq('id', id)
      if (error) throw error
    },
    onMutate: async (id) => {
      const prev = await ob.snapshot()
      ob.set((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }))
      return { prev }
    },
    onSuccess: () => toast.success('המשימה הועברה לארכיון'),
    onError: (_e, _v, ctx) => { ob.rollback(ctx?.prev); fail() },
  })

  return { updateTask, createTask, archiveTask }
}

export function useGroupMutations(boardId: string | undefined) {
  const ob = useOptimisticBoard(boardId)

  const createGroup = useMutation({
    mutationFn: async (values: { name: string; color: string }) => {
      const { data, error } = await supabase
        .from('board_groups')
        .insert({ ...values, board_id: boardId, position: 0 })
        .select()
        .single()
      if (error) throw error
      return data as BoardGroup
    },
    onSuccess: (row) => {
      ob.set((d) => (d.groups.some((g) => g.id === row.id) ? d : { ...d, groups: [...d.groups, row] }))
    },
    onError: fail,
  })

  const updateGroup = useMutation({
    mutationFn: async ({ id, ...patch }: Partial<BoardGroup> & { id: string }) => {
      const { error } = await supabase.from('board_groups').update(patch).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, ...patch }) => {
      const prev = await ob.snapshot()
      ob.set((d) => ({
        ...d,
        groups: d.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)).sort((a, b) => a.position - b.position),
      }))
      return { prev }
    },
    onError: (_e, _v, ctx) => { ob.rollback(ctx?.prev); fail() },
  })

  /** Deleting a group first rehomes its tasks (RLS forbids deleting non-empty groups). */
  const deleteGroup = useMutation({
    mutationFn: async ({ id, moveTasksTo }: { id: string; moveTasksTo: string | null }) => {
      if (moveTasksTo) {
        const { error } = await supabase.from('tasks').update({ group_id: moveTasksTo }).eq('group_id', id)
        if (error) throw error
      }
      const { error } = await supabase.from('board_groups').delete().eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, moveTasksTo }) => {
      const prev = await ob.snapshot()
      ob.set((d) => ({
        ...d,
        groups: d.groups.filter((g) => g.id !== id),
        tasks: moveTasksTo
          ? d.tasks.map((t) => (t.group_id === id ? { ...t, group_id: moveTasksTo } : t))
          : d.tasks,
      }))
      return { prev }
    },
    onError: (_e, _v, ctx) => { ob.rollback(ctx?.prev); fail() },
  })

  return { createGroup, updateGroup, deleteGroup }
}
