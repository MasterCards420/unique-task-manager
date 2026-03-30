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
import type { Client } from '@/types'

const clientSchema = z.object({
  name: z.string().min(1, 'שם הלקוח הוא שדה חובה'),
  contact_name: z.string().optional().default(''),
  contact_email: z.string().email('אימייל לא תקין').optional().or(z.literal('')).default(''),
  contact_phone: z.string().optional().default(''),
  notes: z.string().optional().default(''),
})

type ClientFormData = z.infer<typeof clientSchema>

interface ClientFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client?: Client | null
  onSubmit: (data: ClientFormData) => void
  isLoading?: boolean
}

export default function ClientFormDialog({
  open,
  onOpenChange,
  client,
  onSubmit,
  isLoading,
}: ClientFormDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
  })

  useEffect(() => {
    if (open) {
      reset({
        name: client?.name ?? '',
        contact_name: client?.contact_name ?? '',
        contact_email: client?.contact_email ?? '',
        contact_phone: client?.contact_phone ?? '',
        notes: client?.notes ?? '',
      })
    }
  }, [open, client, reset])

  const handleFormSubmit = (data: ClientFormData) => {
    onSubmit(data)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>{client ? 'עריכת לקוח' : 'הוספת לקוח חדש'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">שם הלקוח *</Label>
            <Input id="name" {...register('name')} />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_name">איש קשר</Label>
            <Input id="contact_name" {...register('contact_name')} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contact_email">אימייל</Label>
              <Input
                id="contact_email"
                type="email"
                dir="ltr"
                className="text-left"
                {...register('contact_email')}
              />
              {errors.contact_email && (
                <p className="text-sm text-destructive">{errors.contact_email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_phone">טלפון</Label>
              <Input
                id="contact_phone"
                dir="ltr"
                className="text-left"
                {...register('contact_phone')}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">הערות</Label>
            <Textarea id="notes" rows={3} {...register('notes')} />
          </div>

          <div className="flex gap-3 justify-start pt-2">
            <Button
              type="submit"
              className="bg-brand-primary hover:bg-brand-primary-light text-white"
              disabled={isLoading}
            >
              {isLoading ? 'שומר...' : client ? 'עדכון' : 'הוספה'}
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
