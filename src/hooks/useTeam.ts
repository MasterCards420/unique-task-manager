import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types'
import type { UserRole } from '@/lib/constants'

export function useTeam(includeInactive = false) {
  return useQuery({
    queryKey: ['team', { includeInactive }],
    queryFn: async () => {
      let query = supabase
        .from('profiles')
        .select('*')
        .order('full_name')

      if (!includeInactive) {
        query = query.eq('is_active', true)
      }

      const { data, error } = await query
      if (error) throw error
      return data as Profile[]
    },
  })
}

export function useCreateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (member: {
      email: string
      password: string
      full_name: string
      role: UserRole
    }) => {
      // Create auth user via Supabase admin API (service role would be needed in prod)
      // For now, use signUp which creates the user + triggers profile creation
      const { data, error } = await supabase.auth.admin.createUser({
        email: member.email,
        password: member.password,
        email_confirm: true,
        user_metadata: {
          full_name: member.full_name,
          role: member.role,
        },
      })
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] })
    },
  })
}

export function useUpdateMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Profile> & { id: string }) => {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return data as Profile
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] })
    },
  })
}
