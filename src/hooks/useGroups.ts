import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { TaskGroup } from '@/types'

export function useTaskGroups(boardUserId: string | null) {
  return useQuery({
    queryKey: ['task-groups', boardUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('task_groups')
        .select('*')
        .eq('board_user_id', boardUserId!)
        .order('sort_order')
      if (error) throw error
      return data as TaskGroup[]
    },
    enabled: !!boardUserId,
  })
}

export function useCreateGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (group: {
      board_user_id: string
      name: string
      color?: string
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('task_groups')
        .insert(group)
        .select()
        .single()
      if (error) throw error
      return data as TaskGroup
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-groups'] })
    },
  })
}

export function useUpdateGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<TaskGroup> & { id: string }) => {
      const { data, error } = await supabase
        .from('task_groups')
        .update(updates)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return data as TaskGroup
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-groups'] })
    },
  })
}

export function useDeleteGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('task_groups')
        .delete()
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-groups'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}
