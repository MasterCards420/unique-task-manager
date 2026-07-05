import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Profile, Client, StatusLabel, PriorityLabel } from '@/types'

const taskSchema = z.object({
  title: z.string().min(1, 'כותרת המשימה היא שדה חובה'),
  description: z.string().optional().default(''),
  assignee_id: z.string().optional().default(''),
  client_id: z.string().optional().default(''),
  status_label_id: z.string().min(1),
  priority_label_id: z.string().min(1),
  due_date: z.string().optional().default(''),
})

type TaskFormData = z.infer<typeof taskSchema>

interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Profile[]
  clients: Client[]
  statusLabels: StatusLabel[]
  priorityLabels: PriorityLabel[]
  defaultStatusLabelId: string
  defaultPriorityLabelId: string
  defaultAssigneeId?: string
  defaultGroupId?: string | null
  onSubmit: (data: TaskFormData & { group_id?: string | null }) => void
  isLoading?: boolean
}

export default function TaskFormDialog({
  open,
  onOpenChange,
  members,
  clients,
  statusLabels,
  priorityLabels,
  defaultStatusLabelId,
  defaultPriorityLabelId,
  defaultAssigneeId,
  defaultGroupId,
  onSubmit,
  isLoading,
}: TaskFormDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      status_label_id: defaultStatusLabelId,
      priority_label_id: defaultPriorityLabelId,
    },
  })

  const statusLabelId = watch('status_label_id')
  const priorityLabelId = watch('priority_label_id')
  const assigneeId = watch('assignee_id')
  const clientId = watch('client_id')

  useEffect(() => {
    if (open) {
      reset({
        title: '',
        description: '',
        assignee_id: defaultAssigneeId || '',
        client_id: '',
        status_label_id: defaultStatusLabelId,
        priority_label_id: defaultPriorityLabelId,
        due_date: '',
      })
    }
  }, [open, reset, defaultStatusLabelId, defaultPriorityLabelId, defaultAssigneeId])

  const handleFormSubmit = (data: TaskFormData) => {
    onSubmit({ ...data, group_id: defaultGroupId })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>משימה חדשה</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">כותרת *</Label>
            <Input id="title" {...register('title')} />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">תיאור</Label>
            <Textarea id="description" rows={3} {...register('description')} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>אחראי</Label>
              <Select
                value={assigneeId}
                onValueChange={(v) => setValue('assignee_id', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="בחר אחראי" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>לקוח</Label>
              <Select
                value={clientId}
                onValueChange={(v) => setValue('client_id', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="בחר לקוח" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>סטטוס</Label>
              <Select
                value={statusLabelId}
                onValueChange={(v) => setValue('status_label_id', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusLabels.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm inline-block"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>עדיפות</Label>
              <Select
                value={priorityLabelId}
                onValueChange={(v) => setValue('priority_label_id', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityLabels.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm inline-block"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_date">תאריך יעד</Label>
              <Input id="due_date" type="date" dir="ltr" {...register('due_date')} />
            </div>
          </div>

          <div className="flex gap-3 justify-start pt-2">
            <Button
              type="submit"
              className="bg-brand-primary hover:bg-brand-primary-light text-white"
              disabled={isLoading}
            >
              {isLoading ? 'שומר...' : 'הוספה'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              ביטול
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
