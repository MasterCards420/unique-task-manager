import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { TaskFilters, PaginatedTasksResponse, Task } from '@/types'

export function useTasks(filters: TaskFilters = {}) {
  const { user } = useAuth()

  return useQuery({
    queryKey: ['tasks', filters],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_tasks_paginated', {
        p_assignee_id: filters.assignee_id ?? null,
        p_client_id: filters.client_id ?? null,
        p_status_label_id: filters.status_label_id ?? null,
        p_priority_label_id: filters.priority_label_id ?? null,
        p_search: filters.search ?? null,
        p_is_archived: filters.is_archived ?? false,
        p_sort_field: filters.sort_field ?? 'created_at',
        p_sort_direction: filters.sort_direction ?? 'desc',
        p_page: filters.page ?? 1,
        p_page_size: filters.page_size ?? 50,
      })
      if (error) throw error
      return data as PaginatedTasksResponse
    },
    enabled: !!user,
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (task: {
      title: string
      description?: string
      assignee_id?: string | null
      client_id?: string | null
      status_label_id: string
      priority_label_id: string
      group_id?: string | null
      due_date?: string | null
    }) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          ...task,
          created_by: user?.id,
        })
        .select()
        .single()
      if (error) throw error
      return data as Task
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Task> & { id: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return data as Task
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}
