import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Client } from '@/types'

export function useClients() {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clients').select('*').order('name')
      if (error) throw error
      return data as Client[]
    },
    enabled: !!profile?.is_active,
    staleTime: 1000 * 60 * 5,
  })
}

export function useClientMutations() {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['clients'] })
    qc.invalidateQueries({ queryKey: ['board'] })
  }

  const create = useMutation({
    mutationFn: async (values: Partial<Client> & { name: string }) => {
      const { data, error } = await supabase.from('clients').insert(values).select().single()
      if (error) throw error
      return data as Client
    },
    onSuccess: invalidate,
  })

  const update = useMutation({
    mutationFn: async ({ id, ...values }: Partial<Client> & { id: string }) => {
      const { error } = await supabase.from('clients').update(values).eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('clients').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  return { create, update, remove }
}
