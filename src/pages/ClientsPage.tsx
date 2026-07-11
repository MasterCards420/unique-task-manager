import { useMemo, useState } from 'react'
import { Building2, Mail, MoreHorizontal, Phone, Plus, Search } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useClients, useClientMutations } from '@/hooks/useClients'
import { useAuth } from '@/contexts/AuthContext'
import ClientFormDialog from '@/components/clients/ClientFormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Client } from '@/types'

export default function ClientsPage() {
  const { isAdmin, profile } = useAuth()
  const { data: clients, isLoading } = useClients()
  const { create, update, remove } = useClientMutations()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)

  // Open-task counts per client, for the "עומס" column.
  const { data: taskCounts } = useQuery({
    queryKey: ['client-task-counts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('client_id')
        .eq('is_archived', false)
        .not('client_id', 'is', null)
      if (error) throw error
      const counts = new Map<string, number>()
      for (const row of data as { client_id: string }[]) {
        counts.set(row.client_id, (counts.get(row.client_id) ?? 0) + 1)
      }
      return counts
    },
    enabled: !!profile?.is_active,
    staleTime: 1000 * 60,
  })

  const filtered = useMemo(() => {
    if (!clients) return []
    const q = search.trim()
    if (!q) return clients
    return clients.filter(
      (c) => c.name.includes(q) || c.contact_name?.includes(q) || c.contact_email?.includes(q)
    )
  }, [clients, search])

  const handleSubmit = async (data: Partial<Client> & { name: string }) => {
    try {
      if (editingClient) {
        await update.mutateAsync({ id: editingClient.id, ...data })
        toast.success('הלקוח עודכן')
      } else {
        await create.mutateAsync({ ...data, is_active: true })
        toast.success('הלקוח נוסף')
      }
      setDialogOpen(false)
      setEditingClient(null)
    } catch {
      toast.error('הפעולה נכשלה')
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Building2 className="h-6 w-6 text-brand-primary" />
        <h1 className="text-2xl font-extrabold">לקוחות</h1>
        {clients && (
          <Badge variant="secondary" className="text-xs">
            {clients.filter((c) => c.is_active).length} פעילים
          </Badge>
        )}
        <div className="mr-auto flex items-center gap-2">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="חיפוש..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-56 pr-9 text-sm"
            />
          </div>
          <Button onClick={() => { setEditingClient(null); setDialogOpen(true) }} className="gap-2">
            <Plus className="h-4 w-4" /> לקוח חדש
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table dir="rtl">
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">שם</TableHead>
                <TableHead className="text-right">איש קשר</TableHead>
                <TableHead className="text-right">יצירת קשר</TableHead>
                <TableHead className="text-center">משימות פתוחות</TableHead>
                <TableHead className="text-center">סטטוס</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((client) => (
                <TableRow key={client.id} className={!client.is_active ? 'opacity-50' : undefined}>
                  <TableCell className="font-medium">{client.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{client.contact_name ?? '—'}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {client.contact_email && (
                        <a href={`mailto:${client.contact_email}`} className="flex items-center gap-1 hover:text-foreground" dir="ltr">
                          <Mail className="h-3 w-3" />{client.contact_email}
                        </a>
                      )}
                      {client.contact_phone && (
                        <span className="flex items-center gap-1" dir="ltr">
                          <Phone className="h-3 w-3" />{client.contact_phone}
                        </span>
                      )}
                      {!client.contact_email && !client.contact_phone && '—'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {(taskCounts?.get(client.id) ?? 0) > 0 ? (
                      <Badge variant="secondary">{taskCounts?.get(client.id)}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={client.is_active ? 'default' : 'secondary'} className={client.is_active ? 'bg-brand-success hover:bg-brand-success' : ''}>
                      {client.is_active ? 'פעיל' : 'מושבת'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {isAdmin && (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon" className="h-8 w-8" />}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem onClick={() => { setEditingClient(client); setDialogOpen(true) }}>
                            עריכה
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => update.mutate({ id: client.id, is_active: !client.is_active })}>
                            {client.is_active ? 'השבתה' : 'הפעלה'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={async () => {
                              try {
                                await remove.mutateAsync(client.id)
                                toast.success('הלקוח נמחק')
                              } catch {
                                toast.error('מחיקה נכשלה')
                              }
                            }}
                          >
                            מחיקה
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                    {search ? 'לא נמצאו לקוחות תואמים' : 'עדיין אין לקוחות — הוסיפו את הראשון'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <ClientFormDialog
        open={dialogOpen}
        onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditingClient(null) }}
        client={editingClient}
        onSubmit={handleSubmit}
        isLoading={create.isPending || update.isPending}
      />
    </div>
  )
}
