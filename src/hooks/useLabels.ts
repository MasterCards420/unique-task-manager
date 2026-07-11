import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Status, Priority } from '@/types'

const REF_STALE = 1000 * 60 * 10

export function useStatuses() {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['statuses'],
    queryFn: async () => {
      const { data, error } = await supabase.from('statuses').select('*').order('position')
      if (error) throw error
      return data as Status[]
    },
    enabled: !!profile?.is_active,
    staleTime: REF_STALE,
  })
}

export function usePriorities() {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['priorities'],
    queryFn: async () => {
      const { data, error } = await supabase.from('priorities').select('*').order('position')
      if (error) throw error
      return data as Priority[]
    },
    enabled: !!profile?.is_active,
    staleTime: REF_STALE,
  })
}

type LabelTable = 'statuses' | 'priorities'

export function useLabelMutations(table: LabelTable) {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [table] })
    // Label edits change how every board renders.
    qc.invalidateQueries({ queryKey: ['board'] })
    qc.invalidateQueries({ queryKey: ['my-work'] })
  }

  const create = useMutation({
    mutationFn: async (values: { name: string; color: string; position: number; is_done?: boolean }) => {
      const { error } = await supabase.from(table).insert(values)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const update = useMutation({
    mutationFn: async ({ id, ...values }: { id: string; name?: string; color?: string; position?: number; is_done?: boolean }) => {
      const { error } = await supabase.from(table).update(values).eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const setDefault = useMutation({
    mutationFn: async (id: string) => {
      // Partial unique index allows exactly one default — clear first.
      const { error: e1 } = await supabase.from(table).update({ is_default: false }).eq('is_default', true)
      if (e1) throw e1
      const { error: e2 } = await supabase.from(table).update({ is_default: true }).eq('id', id)
      if (e2) throw e2
    },
    onSuccess: invalidate,
  })

  return { create, update, remove, setDefault }
}
