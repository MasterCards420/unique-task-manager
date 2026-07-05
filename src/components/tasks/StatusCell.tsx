import { useState, useRef, useEffect } from 'react'
import type { StatusLabel } from '@/types'

interface StatusCellProps {
  statusLabelId: string
  statusName: string
  statusColor: string
  labels: StatusLabel[]
  onChange: (labelId: string) => void
}

export default function StatusCell({
  statusLabelId,
  statusName,
  statusColor,
  labels,
  onChange,
}: StatusCellProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      setTimeout(() => searchRef.current?.focus(), 50)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const filtered = labels.filter((l) =>
    l.name.includes(search.trim())
  )

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full px-2 py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-opacity hover:opacity-90 text-white truncate"
        style={{ backgroundColor: statusColor }}
      >
        {statusName}
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[160px] max-h-[320px] flex flex-col">
          <div className="px-2 pb-1">
            <input
              ref={searchRef}
              type="text"
              placeholder="חפש סטטוס..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:border-blue-400"
            />
          </div>
          <div className="overflow-y-auto flex-1">
            {filtered.map((label) => (
              <button
                key={label.id}
                type="button"
                onClick={() => {
                  onChange(label.id)
                  setOpen(false)
                  setSearch('')
                }}
                className={`w-full px-2 py-1.5 text-xs font-medium text-right text-white hover:opacity-80 transition-opacity ${
                  label.id === statusLabelId ? 'ring-2 ring-inset ring-white/50' : ''
                }`}
                style={{ backgroundColor: label.color }}
              >
                {label.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
