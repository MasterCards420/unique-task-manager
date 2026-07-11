import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Board } from '@/types'

export function useBoards() {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['boards'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('boards')
        .select('*')
        .eq('is_archived', false)
        .order('position')
      if (error) throw error
      return data as Board[]
    },
    enabled: !!profile?.is_active,
  })
}

export function useBoardMutations() {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['boards'] })

  const create = useMutation({
    mutationFn: async (values: { name: string; color: string }) => {
      const { data, error } = await supabase.from('boards').insert(values).select().single()
      if (error) throw error
      return data as Board
    },
    onSuccess: invalidate,
  })

  const update = useMutation({
    mutationFn: async ({ id, ...values }: Partial<Board> & { id: string }) => {
      const { error } = await supabase.from('boards').update(values).eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id, ...values }) => {
      await qc.cancelQueries({ queryKey: ['boards'] })
      const prev = qc.getQueryData<Board[]>(['boards'])
      qc.setQueryData<Board[]>(['boards'], (old) =>
        old?.map((b) => (b.id === id ? { ...b, ...values } : b))
          .sort((a, b) => a.position - b.position)
      )
      qc.setQueryData(['board', id], (old: { board: Board } | undefined) =>
        old ? { ...old, board: { ...old.board, ...values } } : old
      )
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(['boards'], ctx.prev),
    onSettled: invalidate,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('boards').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  return { create, update, remove }
}
