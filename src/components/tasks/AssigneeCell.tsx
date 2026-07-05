import { useState, useRef, useEffect } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { Profile } from '@/types'

interface AssigneeCellProps {
  assigneeName: string | null
  members: Profile[]
  onChange: (assigneeId: string | null) => void
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
}

export default function AssigneeCell({ assigneeName, members, onChange }: AssigneeCellProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5 transition-colors"
      >
        {assigneeName ? (
          <>
            <Avatar className="h-6 w-6">
              <AvatarFallback className="bg-brand-primary text-white text-[10px]">
                {getInitials(assigneeName)}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm truncate max-w-[80px]">{assigneeName}</span>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[160px] max-h-[200px] overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            className="w-full px-3 py-2 text-sm text-right hover:bg-muted/50 text-muted-foreground"
          >
            ללא שיוך
          </button>
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onChange(m.id)
                setOpen(false)
              }}
              className="w-full px-3 py-2 text-sm text-right hover:bg-muted/50 flex items-center gap-2"
            >
              <Avatar className="h-5 w-5">
                <AvatarFallback className="bg-brand-primary text-white text-[9px]">
                  {getInitials(m.full_name)}
                </AvatarFallback>
              </Avatar>
              {m.full_name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
