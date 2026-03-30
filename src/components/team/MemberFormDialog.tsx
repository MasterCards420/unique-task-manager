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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Profile } from '@/types'

const createSchema = z.object({
  full_name: z.string().min(1, 'שם מלא הוא שדה חובה'),
  email: z.string().email('אימייל לא תקין'),
  password: z.string().min(6, 'סיסמה חייבת להכיל לפחות 6 תווים'),
  role: z.enum(['admin', 'member']),
})

const editSchema = z.object({
  full_name: z.string().min(1, 'שם מלא הוא שדה חובה'),
  email: z.string().email('אימייל לא תקין'),
  password: z.string().optional(),
  role: z.enum(['admin', 'member']),
})

type MemberFormData = z.infer<typeof createSchema>

interface MemberFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  member?: Profile | null
  onSubmit: (data: MemberFormData) => void
  isLoading?: boolean
}

export default function MemberFormDialog({
  open,
  onOpenChange,
  member,
  onSubmit,
  isLoading,
}: MemberFormDialogProps) {
  const isEdit = !!member
  const schema = isEdit ? editSchema : createSchema

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<MemberFormData>({
    resolver: zodResolver(schema),
  })

  const role = watch('role')

  useEffect(() => {
    if (open) {
      reset({
        full_name: member?.full_name ?? '',
        email: member?.email ?? '',
        password: '',
        role: member?.role ?? 'member',
      })
    }
  }, [open, member, reset])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'עריכת חבר צוות' : 'הוספת חבר צוות'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">שם מלא *</Label>
            <Input id="full_name" {...register('full_name')} />
            {errors.full_name && (
              <p className="text-sm text-destructive">{errors.full_name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">אימייל *</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              className="text-left"
              disabled={isEdit}
              {...register('email')}
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          {!isEdit && (
            <div className="space-y-2">
              <Label htmlFor="password">סיסמה *</Label>
              <Input
                id="password"
                type="password"
                dir="ltr"
                className="text-left"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>תפקיד</Label>
            <Select
              value={role}
              onValueChange={(v) => setValue('role', v as 'admin' | 'member')}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">חבר צוות</SelectItem>
                <SelectItem value="admin">מנהל</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-3 justify-start pt-2">
            <Button
              type="submit"
              className="bg-brand-primary hover:bg-brand-primary-light text-white"
              disabled={isLoading}
            >
              {isLoading ? 'שומר...' : isEdit ? 'עדכון' : 'הוספה'}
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
