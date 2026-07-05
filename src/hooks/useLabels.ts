import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { StatusLabel, PriorityLabel } from '@/types'

export function useStatusLabels() {
  return useQuery({
    queryKey: ['status-labels'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('status_labels')
        .select('*')
        .eq('is_active', true)
        .order('sort_order')
      if (error) throw error
      return data as StatusLabel[]
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function usePriorityLabels() {
  return useQuery({
    queryKey: ['priority-labels'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('priority_labels')
        .select('*')
        .eq('is_active', true)
        .order('sort_order')
      if (error) throw error
      return data as PriorityLabel[]
    },
    staleTime: 5 * 60 * 1000,
  })
}
