import { useState, useMemo } from 'react'
import { Plus, Search, Building2, Mail, Phone, MoreHorizontal } from 'lucide-react'
import { useClients, useCreateClient, useUpdateClient } from '@/hooks/useClients'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
import ClientFormDialog from '@/components/clients/ClientFormDialog'
import type { Client } from '@/types'

export default function ClientsPage() {
  const { isAdmin } = useAuth()
  const { data: clients, isLoading } = useClients(isAdmin)
  const createClient = useCreateClient()
  const updateClient = useUpdateClient()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)

  const filtered = useMemo(() => {
    if (!clients) return []
    if (!search.trim()) return clients
    const q = search.toLowerCase()
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.contact_name?.toLowerCase().includes(q) ||
        c.contact_email?.toLowerCase().includes(q)
    )
  }, [clients, search])

  const handleCreate = async (data: Partial<Client>) => {
    try {
      await createClient.mutateAsync({
        name: data.name!,
        contact_name: data.contact_name || null,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
        notes: data.notes || null,
        is_active: true,
      })
      setDialogOpen(false)
      toast.success('הלקוח נוסף בהצלחה')
    } catch {
      toast.error('שגיאה בהוספת הלקוח')
    }
  }

  const handleUpdate = async (data: Partial<Client>) => {
    if (!editingClient) return
    try {
      await updateClient.mutateAsync({ id: editingClient.id, ...data })
      setEditingClient(null)
      setDialogOpen(false)
      toast.success('הלקוח עודכן בהצלחה')
    } catch {
      toast.error('שגיאה בעדכון הלקוח')
    }
  }

  const handleToggleActive = async (client: Client) => {
    try {
      await updateClient.mutateAsync({
        id: client.id,
        is_active: !client.is_active,
      })
      toast.success(client.is_active ? 'הלקוח הושבת' : 'הלקוח הופעל')
    } catch {
      toast.error('שגיאה בעדכון הלקוח')
    }
  }

  const openEdit = (client: Client) => {
    setEditingClient(client)
    setDialogOpen(true)
  }

  const openCreate = () => {
    setEditingClient(null)
    setDialogOpen(true)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Building2 className="w-6 h-6 text-brand-primary" />
          <h1 className="text-2xl font-bold">לקוחות</h1>
          {clients && (
            <Badge variant="secondary" className="text-xs">
              {clients.filter((c) => c.is_active).length} פעילים
            </Badge>
          )}
        </div>
        {isAdmin && (
          <Button
            onClick={openCreate}
            className="bg-brand-primary hover:bg-brand-primary-light text-white gap-2"
          >
            <Plus className="w-4 h-4" />
            לקוח חדש
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="חיפוש לקוח..."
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
              <TableHead className="text-right font-semibold">שם הלקוח</TableHead>
              <TableHead className="text-right font-semibold">איש קשר</TableHead>
              <TableHead className="text-right font-semibold">אימייל</TableHead>
              <TableHead className="text-right font-semibold">טלפון</TableHead>
              <TableHead className="text-right font-semibold">סטטוס</TableHead>
              {isAdmin && (
                <TableHead className="text-right font-semibold w-12"></TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  {isAdmin && <TableCell><Skeleton className="h-4 w-8" /></TableCell>}
                </TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="text-center py-8 text-muted-foreground">
                  {search ? 'לא נמצאו לקוחות' : 'אין לקוחות. הוסף לקוח חדש כדי להתחיל.'}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((client) => (
                <TableRow
                  key={client.id}
                  className="hover:bg-muted/30 cursor-pointer"
                  onClick={() => isAdmin && openEdit(client)}
                >
                  <TableCell className="font-medium">{client.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {client.contact_name || '—'}
                  </TableCell>
                  <TableCell>
                    {client.contact_email ? (
                      <span className="flex items-center gap-1 text-sm text-muted-foreground" dir="ltr">
                        <Mail className="w-3 h-3" />
                        {client.contact_email}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    {client.contact_phone ? (
                      <span className="flex items-center gap-1 text-sm text-muted-foreground" dir="ltr">
                        <Phone className="w-3 h-3" />
                        {client.contact_phone}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={client.is_active ? 'default' : 'secondary'} className={client.is_active ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-gray-100 text-gray-500'}>
                      {client.is_active ? 'פעיל' : 'מושבת'}
                    </Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu dir="rtl">
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem onClick={() => openEdit(client)}>
                            עריכה
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleToggleActive(client)}>
                            {client.is_active ? 'השבתה' : 'הפעלה'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Form Dialog */}
      <ClientFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingClient(null)
        }}
        client={editingClient}
        onSubmit={editingClient ? handleUpdate : handleCreate}
        isLoading={createClient.isPending || updateClient.isPending}
      />
    </div>
  )
}
