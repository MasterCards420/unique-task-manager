import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Task } from '@/types'

export interface MyWorkTask extends Task {
  boards: { name: string; color: string; is_archived: boolean }
}

export function useMyWork() {
  const { user, profile } = useAuth()
  return useQuery({
    queryKey: ['my-work', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, boards!inner(name, color, is_archived)')
        .eq('assignee_id', user!.id)
        .eq('is_archived', false)
        .eq('boards.is_archived', false)
        .order('due_date', { ascending: true, nullsFirst: false })
      if (error) throw error
      return data as MyWorkTask[]
    },
    enabled: !!user && !!profile?.is_active,
  })
}
