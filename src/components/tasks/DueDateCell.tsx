import { useState } from 'react'
import { CalendarIcon } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'

interface DueDateCellProps {
  value: string | null
  onChange: (date: string | null) => void
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })
}

function isOverdue(dateStr: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dateStr + 'T00:00:00')
  return due < today
}

export default function DueDateCell({ value, onChange }: DueDateCellProps) {
  const [open, setOpen] = useState(false)

  const overdue = value ? isOverdue(value) : false

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`flex items-center gap-1 text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5 transition-colors ${
            overdue ? 'text-red-600 font-medium' : 'text-muted-foreground'
          }`}
        >
          <CalendarIcon className="w-3 h-3" />
          {value ? formatDate(value) : '—'}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value ? new Date(value + 'T00:00:00') : undefined}
          onSelect={(date) => {
            if (date) {
              const yyyy = date.getFullYear()
              const mm = String(date.getMonth() + 1).padStart(2, '0')
              const dd = String(date.getDate()).padStart(2, '0')
              onChange(`${yyyy}-${mm}-${dd}`)
            } else {
              onChange(null)
            }
            setOpen(false)
          }}
        />
        {value && (
          <div className="p-2 border-t">
            <button
              type="button"
              onClick={() => {
                onChange(null)
                setOpen(false)
              }}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              הסר תאריך
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
