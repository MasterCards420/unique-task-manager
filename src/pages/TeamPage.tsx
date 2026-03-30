import { useState, useMemo } from 'react'
import { Plus, Search, Users, MoreHorizontal, Shield, User } from 'lucide-react'
import { useTeam, useCreateMember, useUpdateMember } from '@/hooks/useTeam'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import MemberFormDialog from '@/components/team/MemberFormDialog'
import type { Profile } from '@/types'

export default function TeamPage() {
  const { isAdmin } = useAuth()
  const { data: members, isLoading } = useTeam(isAdmin)
  const createMember = useCreateMember()
  const updateMember = useUpdateMember()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<Profile | null>(null)

  const filtered = useMemo(() => {
    if (!members) return []
    if (!search.trim()) return members
    const q = search.toLowerCase()
    return members.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
    )
  }, [members, search])

  const handleCreate = async (data: { email: string; password: string; full_name: string; role: 'admin' | 'member' }) => {
    try {
      await createMember.mutateAsync(data)
      setDialogOpen(false)
      toast.success('חבר הצוות נוסף בהצלחה')
    } catch {
      toast.error('שגיאה בהוספת חבר הצוות')
    }
  }

  const handleUpdate = async (data: { full_name: string; role: 'admin' | 'member' }) => {
    if (!editingMember) return
    try {
      await updateMember.mutateAsync({
        id: editingMember.id,
        full_name: data.full_name,
        role: data.role,
      })
      setEditingMember(null)
      setDialogOpen(false)
      toast.success('חבר הצוות עודכן בהצלחה')
    } catch {
      toast.error('שגיאה בעדכון חבר הצוות')
    }
  }

  const handleToggleActive = async (member: Profile) => {
    try {
      await updateMember.mutateAsync({
        id: member.id,
        is_active: !member.is_active,
      })
      toast.success(member.is_active ? 'המשתמש הושבת' : 'המשתמש הופעל')
    } catch {
      toast.error('שגיאה בעדכון המשתמש')
    }
  }

  const openEdit = (member: Profile) => {
    setEditingMember(member)
    setDialogOpen(true)
  }

  const openCreate = () => {
    setEditingMember(null)
    setDialogOpen(true)
  }

  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)

  if (!isAdmin) {
    return (
      <div className="text-center py-12">
        <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">אין הרשאה</h2>
        <p className="text-muted-foreground">רק מנהלים יכולים לגשת לדף זה</p>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-brand-primary" />
          <h1 className="text-2xl font-bold">צוות</h1>
          {members && (
            <Badge variant="secondary" className="text-xs">
              {members.filter((m) => m.is_active).length} פעילים
            </Badge>
          )}
        </div>
        <Button
          onClick={openCreate}
          className="bg-brand-primary hover:bg-brand-primary-light text-white gap-2"
        >
          <Plus className="w-4 h-4" />
          חבר צוות חדש
        </Button>
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="חיפוש..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-9"
        />
      </div>

      {/* Table */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="text-right font-semibold">שם</TableHead>
              <TableHead className="text-right font-semibold">אימייל</TableHead>
              <TableHead className="text-right font-semibold">תפקיד</TableHead>
              <TableHead className="text-right font-semibold">סטטוס</TableHead>
              <TableHead className="text-right font-semibold w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                </TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  {search ? 'לא נמצאו חברי צוות' : 'אין חברי צוות.'}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((member) => (
                <TableRow key={member.id} className="hover:bg-muted/30">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-brand-primary text-white text-xs">
                          {getInitials(member.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{member.full_name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground" dir="ltr">
                    {member.email}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        member.role === 'admin'
                          ? 'text-brand-accent-dark bg-amber-50 border-amber-200'
                          : 'text-muted-foreground'
                      }
                    >
                      {member.role === 'admin' ? (
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          מנהל
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          חבר צוות
                        </span>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={member.is_active ? 'default' : 'secondary'}
                      className={
                        member.is_active
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                          : 'bg-gray-100 text-gray-500'
                      }
                    >
                      {member.is_active ? 'פעיל' : 'מושבת'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu dir="rtl">
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onClick={() => openEdit(member)}>
                          עריכה
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleActive(member)}>
                          {member.is_active ? 'השבתה' : 'הפעלה'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Form Dialog */}
      <MemberFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingMember(null)
        }}
        member={editingMember}
        onSubmit={editingMember ? handleUpdate : handleCreate}
        isLoading={createMember.isPending || updateMember.isPending}
      />
    </div>
  )
}
