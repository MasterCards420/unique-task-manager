import { useState, useRef, useEffect } from 'react'
import type { PriorityLabel } from '@/types'

interface PriorityCellProps {
  priorityLabelId: string
  priorityName: string
  priorityColor: string
  labels: PriorityLabel[]
  onChange: (labelId: string) => void
}

export default function PriorityCell({
  priorityLabelId,
  priorityName,
  priorityColor,
  labels,
  onChange,
}: PriorityCellProps) {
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
        className="w-full px-2 py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-opacity hover:opacity-90 text-white truncate"
        style={{ backgroundColor: priorityColor }}
      >
        {priorityName}
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[100px]">
          {labels.map((label) => (
            <button
              key={label.id}
              type="button"
              onClick={() => {
                onChange(label.id)
                setOpen(false)
              }}
              className={`w-full px-2 py-1.5 text-xs font-medium text-right text-white hover:opacity-80 transition-opacity ${
                label.id === priorityLabelId ? 'ring-2 ring-inset ring-white/50' : ''
              }`}
              style={{ backgroundColor: label.color }}
            >
              {label.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
