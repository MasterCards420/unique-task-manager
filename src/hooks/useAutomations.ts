import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Automation } from '@/types'

export function useAutomations(boardId: string | undefined) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['automations', boardId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('automations')
        .select('*')
        .eq('board_id', boardId!)
        .order('created_at')
      if (error) throw error
      return data as Automation[]
    },
    enabled: !!boardId && !!profile?.is_active,
  })
}

export function useAutomationMutations(boardId: string | undefined) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['automations', boardId] })

  const create = useMutation({
    mutationFn: async (values: Pick<Automation, 'when_status_id' | 'action' | 'target_group_id' | 'target_user_id'>) => {
      const { error } = await supabase
        .from('automations')
        .insert({ ...values, board_id: boardId, created_by: user?.id })
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const toggle = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('automations').update({ is_active }).eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('automations').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  return { create, toggle, remove }
}
