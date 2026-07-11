import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { AppNotification } from '@/types'

export function notificationText(n: AppNotification): string {
  const t = n.payload.task_title ?? 'משימה'
  switch (n.kind) {
    case 'task_assigned': return `הוקצתה לך משימה: ${t}`
    case 'status_changed': return `הסטטוס של "${t}" שונה ל"${n.payload.status_name}"`
    case 'due_changed': return `עודכן דדליין ל"${t}"`
    case 'comment_added': return `תגובה חדשה ב"${t}"`
    case 'due_today': return `"${t}" מגיעה לדדליין היום`
    case 'overdue': return `"${t}" עברה את הדדליין`
    case 'automation': return `אוטומציה: "${t}" הגיעה לסטטוס ${n.payload.status_name ?? ''}`
    default: return t
  }
}

export function useNotifications() {
  const { user, profile } = useAuth()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60)
      if (error) throw error
      return data as AppNotification[]
    },
    enabled: !!profile?.is_active,
  })

  useEffect(() => {
    if (!user || !profile?.is_active) return
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          const n = payload.new as AppNotification
          qc.setQueryData<AppNotification[]>(['notifications'], (old) =>
            old ? [n, ...old].slice(0, 60) : [n])
          toast(notificationText(n), { icon: '🔔' })
        })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, profile?.is_active, qc])

  return query
}

export function useNotificationMutations() {
  const qc = useQueryClient()

  const patchLocal = (fn: (n: AppNotification) => AppNotification) =>
    qc.setQueryData<AppNotification[]>(['notifications'], (old) => old?.map(fn))

  const markRead = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onMutate: (id) => {
      patchLocal((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    },
  })

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .is('read_at', null)
      if (error) throw error
    },
    onMutate: () => {
      patchLocal((n) => (n.read_at ? n : { ...n, read_at: new Date().toISOString() }))
    },
  })

  return { markRead, markAllRead }
}
