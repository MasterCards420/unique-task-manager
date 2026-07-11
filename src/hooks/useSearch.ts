import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Task } from '@/types'

export interface SearchTask extends Task {
  boards: { name: string; color: string }
}

/** Server-side task search for the command palette (boards/clients match client-side). */
export function useTaskSearch(query: string) {
  const { profile } = useAuth()
  const q = query.trim()
  return useQuery({
    queryKey: ['task-search', q],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, boards!inner(name, color)')
        .ilike('title', `%${q}%`)
        .eq('is_archived', false)
        .limit(15)
      if (error) throw error
      return data as SearchTask[]
    },
    enabled: q.length >= 2 && !!profile?.is_active,
    staleTime: 1000 * 30,
  })
}
