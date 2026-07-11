import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LayoutGrid, Building2, CheckSquare } from 'lucide-react'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { useBoards } from '@/hooks/useBoards'
import { useClients } from '@/hooks/useClients'
import { useTaskSearch } from '@/hooks/useSearch'

export default function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { data: boards = [] } = useBoards()
  const { data: clients = [] } = useClients()
  const { data: tasks = [] } = useTaskSearch(query)

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const go = (path: string) => {
    onOpenChange(false)
    navigate(path)
  }

  const q = query.trim()
  const matchingBoards = q ? boards.filter((b) => b.name.includes(q)) : boards.slice(0, 5)
  const matchingClients = q ? clients.filter((c) => c.name.includes(q)).slice(0, 5) : []

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="חיפוש" description="חיפוש בכל המערכת">
      <Command shouldFilter={false} dir="rtl">
        <CommandInput
          placeholder="חיפוש משימות, לוחות ולקוחות..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
        <CommandEmpty>לא נמצאו תוצאות</CommandEmpty>
        {matchingBoards.length > 0 && (
          <CommandGroup heading="לוחות">
            {matchingBoards.map((b) => (
              <CommandItem key={b.id} value={`board-${b.id}`} onSelect={() => go(`/boards/${b.id}`)}>
                <LayoutGrid className="ml-2 h-4 w-4" style={{ color: b.color }} />
                {b.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {tasks.length > 0 && (
          <CommandGroup heading="משימות">
            {tasks.map((t) => (
              <CommandItem
                key={t.id}
                value={`task-${t.id}`}
                onSelect={() => go(`/boards/${t.board_id}?task=${t.id}`)}
              >
                <CheckSquare className="ml-2 h-4 w-4 text-muted-foreground" />
                <span className="truncate">{t.title}</span>
                <span className="mr-auto pr-2 text-xs text-muted-foreground">{t.boards.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
          {matchingClients.length > 0 && (
            <CommandGroup heading="לקוחות">
              {matchingClients.map((c) => (
                <CommandItem key={c.id} value={`client-${c.id}`} onSelect={() => go('/clients')}>
                  <Building2 className="ml-2 h-4 w-4 text-muted-foreground" />
                  {c.name}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
