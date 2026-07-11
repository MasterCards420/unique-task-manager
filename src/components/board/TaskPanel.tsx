import { useEffect, useMemo, useRef, useState } from 'react'
import { format, formatDistanceToNow, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'
import {
  Archive, Download, FileText, Image as ImageIcon, Loader2, Paperclip, Send, Trash2, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useTaskMutations } from '@/hooks/useBoardData'
import { useTaskDetails, useCommentMutations, useAttachmentMutations, getAttachmentUrl } from '@/hooks/useTaskDetails'
import { useStatuses, usePriorities } from '@/hooks/useLabels'
import { useActiveMembers, useTeam } from '@/hooks/useTeam'
import { useClients } from '@/hooks/useClients'
import { useAuth } from '@/contexts/AuthContext'
import { LabelPillCell, AssigneeCell, ClientCell, DueDateCell } from './cells'
import UserAvatar from '@/components/common/UserAvatar'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatFileSize } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Task, TaskActivity } from '@/types'

export default function TaskPanel({
  task,
  groupName,
  onClose,
}: {
  task: Task | null
  groupName: string | undefined
  onClose: () => void
}) {
  const boardId = task?.board_id
  const { updateTask, archiveTask } = useTaskMutations(boardId)
  const { data: details } = useTaskDetails(task?.id ?? null)
  const { addComment, deleteComment } = useCommentMutations(task?.id ?? null)
  const { upload, remove } = useAttachmentMutations(task?.id ?? null)
  const { data: statuses = [] } = useStatuses()
  const { data: priorities = [] } = usePriorities()
  const { data: members = [] } = useActiveMembers()
  const { data: team = [] } = useTeam()
  const { data: clients = [] } = useClients()
  const { user } = useAuth()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [comment, setComment] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const descTimer = useRef<ReturnType<typeof setTimeout>>(null)

  useEffect(() => {
    setTitle(task?.title ?? '')
    setDescription(task?.description ?? '')
    setComment('')
  }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const memberById = useMemo(() => new Map(team.map((m) => [m.id, m])), [team])

  if (!task) return null

  const status = statuses.find((s) => s.id === task.status_id)
  const isDone = !!status?.is_done

  const commitTitle = () => {
    const t = title.trim()
    if (t && t !== task.title) updateTask.mutate({ id: task.id, title: t })
    else setTitle(task.title)
  }

  const onDescriptionChange = (v: string) => {
    setDescription(v)
    if (descTimer.current) clearTimeout(descTimer.current)
    descTimer.current = setTimeout(() => {
      updateTask.mutate({ id: task.id, description: v.trim() || null })
    }, 800)
  }

  const submitComment = () => {
    const body = comment.trim()
    if (!body) return
    addComment.mutate(body)
    setComment('')
  }

  const download = async (path: string) => {
    const url = await getAttachmentUrl(path)
    if (url) window.open(url, '_blank')
    else toast.error('לא הצלחנו להוריד את הקובץ')
  }

  return (
    <Sheet open={!!task} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="left" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl" dir="rtl">
        {/* header */}
        <div className="flex items-start justify-between gap-2 border-b border-border px-6 pb-4 pt-5">
          <textarea
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commitTitle())}
            rows={Math.min(3, Math.ceil(title.length / 40)) || 1}
            className={cn(
              'w-full resize-none bg-transparent text-lg font-bold leading-snug focus:outline-none',
              isDone && 'text-muted-foreground line-through'
            )}
          />
          <div className="flex flex-shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
              onClick={() => { archiveTask.mutate(task.id); onClose() }}
            >
              <Archive className="h-4 w-4" />
              ארכיון
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* meta grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-border px-6 py-4 text-sm">
          <MetaField label="סטטוס">
            <div className="h-8 overflow-hidden rounded-md">
              <LabelPillCell value={status} options={statuses} celebrate
                onChange={(id) => updateTask.mutate({ id: task.id, status_id: id })} />
            </div>
          </MetaField>
          <MetaField label="עדיפות">
            <div className="h-8 overflow-hidden rounded-md">
              <LabelPillCell value={priorities.find((p) => p.id === task.priority_id)} options={priorities}
                onChange={(id) => updateTask.mutate({ id: task.id, priority_id: id })} />
            </div>
          </MetaField>
          <MetaField label="אחראי">
            <div className="flex h-8 items-center rounded-md border border-border">
              <AssigneeCell assignee={memberById.get(task.assignee_id ?? '')} members={members}
                onChange={(id) => updateTask.mutate({ id: task.id, assignee_id: id })} />
            </div>
          </MetaField>
          <MetaField label="לקוח">
            <div className="flex h-8 items-center rounded-md border border-border">
              <ClientCell client={clients.find((c) => c.id === task.client_id)} clients={clients}
                onChange={(id) => updateTask.mutate({ id: task.id, client_id: id })} />
            </div>
          </MetaField>
          <MetaField label="דדליין">
            <div className="flex h-8 items-center rounded-md border border-border">
              <DueDateCell value={task.due_date} isDone={isDone}
                onChange={(v) => updateTask.mutate({ id: task.id, due_date: v })} />
            </div>
          </MetaField>
          <MetaField label="קבוצה">
            <div className="flex h-8 items-center px-1 text-sm text-muted-foreground">{groupName ?? '—'}</div>
          </MetaField>
        </div>

        {/* description */}
        <div className="border-b border-border px-6 py-4">
          <Textarea
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="תיאור המשימה — מה צריך לקרות, קישורים, הקשר..."
            className="min-h-[70px] resize-none border-0 bg-secondary/50 text-sm focus-visible:ring-1"
          />
        </div>

        {/* tabs */}
        <Tabs defaultValue="comments" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-6 mt-3 grid w-auto grid-cols-3">
            <TabsTrigger value="comments">
              תגובות{details?.comments.length ? ` · ${details.comments.length}` : ''}
            </TabsTrigger>
            <TabsTrigger value="files">
              קבצים{details?.attachments.length ? ` · ${details.attachments.length}` : ''}
            </TabsTrigger>
            <TabsTrigger value="activity">פעילות</TabsTrigger>
          </TabsList>

          {/* comments */}
          <TabsContent value="comments" className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {details?.comments.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  עדיין אין תגובות — התחילו את השיחה 💬
                </p>
              )}
              {details?.comments.map((c) => {
                const author = memberById.get(c.author_id)
                const mine = c.author_id === user?.id
                return (
                  <div key={c.id} className="group/comment flex gap-3">
                    <UserAvatar user={author} size="sm" className="mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold">{author?.full_name ?? 'חבר צוות'}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDistanceToNow(parseISO(c.created_at), { addSuffix: true, locale: he })}
                        </span>
                        {mine && (
                          <button
                            onClick={() => deleteComment.mutate(c.id)}
                            className="text-muted-foreground/0 transition-colors hover:!text-destructive group-hover/comment:text-muted-foreground/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 whitespace-pre-wrap break-words rounded-lg rounded-tr-none bg-secondary/70 px-3 py-2 text-sm leading-relaxed">
                        {c.body}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="border-t border-border px-6 py-3">
              <div className="flex items-end gap-2">
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      submitComment()
                    }
                  }}
                  placeholder="כתבו תגובה... (Enter לשליחה)"
                  className="max-h-32 min-h-[40px] flex-1 resize-none text-sm"
                />
                <Button size="icon" className="h-10 w-10 flex-shrink-0" onClick={submitComment} disabled={!comment.trim()}>
                  <Send className="h-4 w-4 -scale-x-100" />
                </Button>
              </div>
            </div>
          </TabsContent>

          {/* files */}
          <TabsContent value="files" className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) upload.mutate(f)
                e.target.value = ''
              }}
            />
            <Button
              variant="outline"
              className="mb-4 w-full gap-2 border-dashed"
              onClick={() => fileInputRef.current?.click()}
              disabled={upload.isPending}
            >
              {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              {upload.isPending ? 'מעלה...' : 'העלאת קובץ (עד 25MB)'}
            </Button>
            <div className="space-y-2">
              {details?.attachments.map((a) => {
                const isImage = a.mime_type?.startsWith('image/')
                return (
                  <div key={a.id} className="group/file flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-secondary">
                      {isImage ? <ImageIcon className="h-4 w-4 text-brand-info" /> : <FileText className="h-4 w-4 text-muted-foreground" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.file_name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatFileSize(a.file_size)} · {memberById.get(a.uploaded_by ?? '')?.full_name ?? ''} ·{' '}
                        {format(parseISO(a.created_at), 'd.M.yy')}
                      </p>
                    </div>
                    <button onClick={() => download(a.storage_path)} className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" title="הורדה">
                      <Download className="h-4 w-4" />
                    </button>
                    {(a.uploaded_by === user?.id) && (
                      <button onClick={() => remove.mutate(a)} className="rounded p-1.5 text-muted-foreground/0 transition-colors hover:!text-destructive group-hover/file:text-muted-foreground/50" title="מחיקה">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )
              })}
              {details?.attachments.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">אין קבצים מצורפים</p>
              )}
            </div>
          </TabsContent>

          {/* activity */}
          <TabsContent value="activity" className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-3">
              {details?.activity.map((a) => (
                <ActivityRow key={a.id} activity={a} actorName={a.actor_id ? memberById.get(a.actor_id)?.full_name : undefined} />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}

function MetaField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 flex-shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function activityText(a: TaskActivity, actorName: string | undefined): string {
  const who = a.payload.via === 'automation' ? '🤖 אוטומציה' : actorName ?? 'מישהו'
  const p = a.payload as Record<string, { name?: string } | string | null>
  const nameOf = (v: unknown) => (typeof v === 'object' && v !== null ? (v as { name?: string }).name ?? '' : String(v ?? '—'))
  switch (a.kind) {
    case 'created': return `${who} יצר/ה את המשימה`
    case 'status_changed': return `${who} שינה/תה סטטוס: ${nameOf(p.old)} ← ${nameOf(p.new)}`
    case 'priority_changed': return `${who} שינה/תה עדיפות: ${nameOf(p.old)} ← ${nameOf(p.new)}`
    case 'assignee_changed': return `${who} העביר/ה אחריות: ${nameOf(p.old) || 'ללא'} ← ${nameOf(p.new) || 'ללא'}`
    case 'client_changed': return `${who} שינה/תה לקוח: ${nameOf(p.old) || 'ללא'} ← ${nameOf(p.new) || 'ללא'}`
    case 'due_changed': return `${who} עדכן/ה דדליין ל-${p.new ? format(parseISO(String(p.new)), 'd.M.yy') : 'ללא'}`
    case 'moved_group': return `${who} העביר/ה מקבוצה "${nameOf(p.old)}" ל"${nameOf(p.new)}"`
    case 'title_changed': return `${who} שינה/תה את שם המשימה`
    case 'description_changed': return `${who} עדכן/ה את התיאור`
    case 'archived': return `${who} העביר/ה לארכיון`
    case 'restored': return `${who} שחזר/ה מהארכיון`
    case 'attachment_added': return `${who} צירף/ה קובץ: ${String(p.file_name ?? '')}`
    case 'attachment_removed': return `${who} הסיר/ה קובץ: ${String(p.file_name ?? '')}`
    default: return `${who} עדכן/ה את המשימה`
  }
}

function ActivityRow({ activity, actorName }: { activity: TaskActivity; actorName?: string }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="h-1.5 w-1.5 flex-shrink-0 translate-y-[-2px] rounded-full bg-brand-accent" />
      <span className="min-w-0 flex-1 leading-relaxed text-foreground/80">
        {activityText(activity, actorName)}
      </span>
      <span className="flex-shrink-0 text-[11px] text-muted-foreground">
        {formatDistanceToNow(parseISO(activity.created_at), { addSuffix: true, locale: he })}
      </span>
    </div>
  )
}
