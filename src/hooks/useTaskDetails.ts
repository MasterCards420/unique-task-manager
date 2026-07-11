import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { TaskComment, TaskAttachment, TaskActivity } from '@/types'

export interface TaskDetails {
  comments: TaskComment[]
  attachments: TaskAttachment[]
  activity: TaskActivity[]
}

export function useTaskDetails(taskId: string | null) {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['task-details', taskId],
    queryFn: async (): Promise<TaskDetails> => {
      const [commentsRes, attachmentsRes, activityRes] = await Promise.all([
        supabase.from('task_comments').select('*').eq('task_id', taskId!).order('created_at'),
        supabase.from('task_attachments').select('*').eq('task_id', taskId!).order('created_at'),
        supabase.from('task_activity').select('*').eq('task_id', taskId!).order('created_at', { ascending: false }).limit(80),
      ])
      if (commentsRes.error) throw commentsRes.error
      if (attachmentsRes.error) throw attachmentsRes.error
      if (activityRes.error) throw activityRes.error
      return {
        comments: commentsRes.data as TaskComment[],
        attachments: attachmentsRes.data as TaskAttachment[],
        activity: activityRes.data as TaskActivity[],
      }
    },
    enabled: !!taskId && !!profile?.is_active,
  })

  // Comments/attachments from teammates while the panel is open.
  useEffect(() => {
    if (!taskId || !profile?.is_active) return
    const channel = supabase
      .channel(`task:${taskId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'task_comments', filter: `task_id=eq.${taskId}` },
        () => qc.invalidateQueries({ queryKey: ['task-details', taskId] }))
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'task_attachments', filter: `task_id=eq.${taskId}` },
        () => qc.invalidateQueries({ queryKey: ['task-details', taskId] }))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [taskId, profile?.is_active, qc])

  return query
}

export function useCommentMutations(taskId: string | null) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['task-details', taskId] })

  const addComment = useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase
        .from('task_comments')
        .insert({ task_id: taskId, author_id: user?.id, body })
      if (error) throw error
    },
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: ['task-details', taskId] })
      const prev = qc.getQueryData<TaskDetails>(['task-details', taskId])
      qc.setQueryData<TaskDetails>(['task-details', taskId], (old) =>
        old
          ? {
              ...old,
              comments: [...old.comments, {
                id: `temp-${crypto.randomUUID()}`,
                task_id: taskId!,
                author_id: user?.id ?? '',
                body,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              }],
            }
          : old
      )
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['task-details', taskId], ctx.prev)
      toast.error('התגובה לא נשלחה')
    },
    onSettled: invalidate,
  })

  const deleteComment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('task_comments').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: invalidate,
  })

  return { addComment, deleteComment }
}

function storageSafeName(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  const ext = dot > -1 ? fileName.slice(dot + 1).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) : ''
  return ext ? `${crypto.randomUUID()}.${ext}` : crypto.randomUUID()
}

export function useAttachmentMutations(taskId: string | null) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['task-details', taskId] })

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 25 * 1024 * 1024) throw new Error('הקובץ גדול מ-25MB')
      const path = `${taskId}/${storageSafeName(file.name)}`
      const { error: upErr } = await supabase.storage.from('task-attachments').upload(path, file)
      if (upErr) throw upErr
      const { error } = await supabase.from('task_attachments').insert({
        task_id: taskId,
        uploaded_by: user?.id,
        file_name: file.name,
        storage_path: path,
        file_size: file.size,
        mime_type: file.type || null,
      })
      if (error) throw error
    },
    onSuccess: () => { invalidate(); toast.success('הקובץ הועלה') },
    onError: (e) => toast.error(e instanceof Error && e.message.includes('25MB') ? e.message : 'העלאת הקובץ נכשלה'),
  })

  const remove = useMutation({
    mutationFn: async (attachment: TaskAttachment) => {
      const { error } = await supabase.from('task_attachments').delete().eq('id', attachment.id)
      if (error) throw error
      await supabase.storage.from('task-attachments').remove([attachment.storage_path])
    },
    onSettled: invalidate,
  })

  return { upload, remove }
}

export async function getAttachmentUrl(storagePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('task-attachments')
    .createSignedUrl(storagePath, 60 * 60)
  if (error) return null
  return data.signedUrl
}
