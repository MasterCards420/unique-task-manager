import { useState } from 'react'
import { BellRing, Check, Shield, Users } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useTeam, useUpdateMember } from '@/hooks/useTeam'
import UserAvatar from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import type { Profile, UserRole } from '@/types'

export default function TeamPage() {
  const { isAdmin, user } = useAuth()
  const { data: members, isLoading } = useTeam()
  const updateMember = useUpdateMember()
  const [busy, setBusy] = useState<string | null>(null)

  const pending = (members ?? []).filter((m) => !m.is_active)
  const active = (members ?? []).filter((m) => m.is_active)

  const approve = async (member: Profile) => {
    setBusy(member.id)
    try {
      await updateMember.mutateAsync({ id: member.id, is_active: true })
      toast.success(`${member.full_name} אושר/ה — המסך שלו/ה נפתח אוטומטית`)
    } catch {
      toast.error('האישור נכשל')
    } finally {
      setBusy(null)
    }
  }

  const setRole = async (member: Profile, role: UserRole) => {
    try {
      await updateMember.mutateAsync({ id: member.id, role })
      toast.success('התפקיד עודכן')
    } catch {
      toast.error('עדכון התפקיד נכשל')
    }
  }

  const toggleActive = async (member: Profile, is_active: boolean) => {
    if (member.id === user?.id) {
      toast.error('אי אפשר להשבית את עצמך')
      return
    }
    try {
      await updateMember.mutateAsync({ id: member.id, is_active })
      toast.success(is_active ? 'החשבון הופעל' : 'החשבון הושבת')
    } catch {
      toast.error('הפעולה נכשלה')
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Users className="h-6 w-6 text-brand-primary" />
        <h1 className="text-2xl font-extrabold">הצוות</h1>
        <Badge variant="secondary" className="text-xs">{active.length} פעילים</Badge>
      </div>

      {/* Pending approvals */}
      {isAdmin && pending.length > 0 && (
        <div className="mb-8 rounded-xl border-2 border-brand-accent/40 bg-brand-accent/5 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <BellRing className="h-4 w-4 text-brand-accent-dark" />
            ממתינים לאישור ({pending.length})
          </h2>
          <div className="space-y-2">
            {pending.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
                <UserAvatar user={m} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{m.full_name}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">{m.email}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  נרשם/ה {format(parseISO(m.created_at), 'd.M.yy')}
                </span>
                <Button size="sm" className="gap-1.5" disabled={busy === m.id} onClick={() => approve(m)}>
                  <Check className="h-4 w-4" /> אישור
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isAdmin && pending.length > 0 && (
        <p className="mb-6 text-sm text-muted-foreground">
          {pending.length} נרשמים ממתינים לאישור אדמין.
        </p>
      )}

      {/* How to join hint */}
      <div className="mb-6 rounded-lg bg-secondary/60 px-4 py-3 text-sm text-muted-foreground">
        להוספת חבר צוות: שלחו לו את כתובת המערכת, הוא נרשם בעצמו (הרשמה ← שם + אימייל + סיסמה),
        {isAdmin ? ' ואז מאשרים אותו כאן.' : ' ואדמין מאשר אותו כאן.'}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table dir="rtl">
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">חבר צוות</TableHead>
                <TableHead className="text-right">אימייל</TableHead>
                <TableHead className="text-center">תפקיד</TableHead>
                {isAdmin && <TableHead className="text-center">פעיל</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {active.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <UserAvatar user={m} />
                      <span className="font-medium">{m.full_name}</span>
                      {m.id === user?.id && <Badge variant="secondary" className="text-[10px]">את/ה</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground" dir="ltr">{m.email}</TableCell>
                  <TableCell className="text-center">
                    {isAdmin && m.id !== user?.id ? (
                      <Select value={m.role} onValueChange={(v) => v && setRole(m, v as UserRole)}>
                        <SelectTrigger className="mx-auto h-8 w-28 text-xs">
                          <SelectValue>{m.role === 'admin' ? 'אדמין' : 'חבר צוות'}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member">חבר צוות</SelectItem>
                          <SelectItem value="admin">אדמין</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant={m.role === 'admin' ? 'default' : 'secondary'} className="gap-1 text-[11px]">
                        {m.role === 'admin' && <Shield className="h-3 w-3" />}
                        {m.role === 'admin' ? 'אדמין' : 'חבר צוות'}
                      </Badge>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-center">
                      <Switch
                        checked={m.is_active}
                        disabled={m.id === user?.id}
                        onCheckedChange={(v) => toggleActive(m, v)}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
