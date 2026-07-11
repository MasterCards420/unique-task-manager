import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Profile, UserRole } from '@/types'

export function useTeam() {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['team'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('full_name')
      if (error) throw error
      return data as Profile[]
    },
    enabled: !!profile?.is_active,
    staleTime: 1000 * 60 * 5,
  })
}

/** Active members only — for assignee pickers. */
export function useActiveMembers() {
  const team = useTeam()
  return { ...team, data: team.data?.filter((m) => m.is_active) }
}

export function useUpdateMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...values }: { id: string; is_active?: boolean; role?: UserRole; full_name?: string; color?: string }) => {
      const { error } = await supabase.from('profiles').update(values).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team'] }),
  })
}
