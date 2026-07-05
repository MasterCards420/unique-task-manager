import { useState, useRef, useEffect } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { Client } from '@/types'

interface ClientCellProps {
  clientName: string | null
  clients: Client[]
  onChange: (clientId: string | null) => void
}

export default function ClientCell({ clientName, clients, onChange }: ClientCellProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const newNameRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
        setIsCreating(false)
        setNewName('')
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      setTimeout(() => searchRef.current?.focus(), 50)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  useEffect(() => {
    if (isCreating) {
      setTimeout(() => newNameRef.current?.focus(), 50)
    }
  }, [isCreating])

  const filtered = clients.filter((c) =>
    c.name.includes(search.trim())
  )

  const handleCreateClient = async () => {
    if (!newName.trim()) return
    try {
      const { data, error } = await supabase
        .from('clients')
        .insert({ name: newName.trim(), is_active: true })
        .select()
        .single()
      if (error) throw error
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      onChange(data.id)
      setOpen(false)
      setIsCreating(false)
      setNewName('')
      toast.success('הלקוח נוצר בהצלחה')
    } catch {
      toast.error('שגיאה ביצירת הלקוח')
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5 transition-colors truncate max-w-[120px] block"
      >
        {clientName || <span className="text-muted-foreground">—</span>}
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[180px] max-h-[260px] flex flex-col">
          <div className="px-2 pb-1">
            <input
              ref={searchRef}
              type="text"
              placeholder="חפש לקוח..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:border-blue-400"
            />
          </div>
          <div className="overflow-y-auto flex-1">
            <button
              type="button"
              onClick={() => {
                onChange(null)
                setOpen(false)
                setSearch('')
              }}
              className="w-full px-3 py-2 text-sm text-right hover:bg-muted/50 text-muted-foreground"
            >
              ללא לקוח
            </button>
            {filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onChange(c.id)
                  setOpen(false)
                  setSearch('')
                }}
                className="w-full px-3 py-2 text-sm text-right hover:bg-muted/50"
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="border-t border-gray-100 px-2 pt-1">
            {isCreating ? (
              <div className="flex gap-1">
                <input
                  ref={newNameRef}
                  type="text"
                  placeholder="שם הלקוח..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateClient()
                    if (e.key === 'Escape') {
                      setIsCreating(false)
                      setNewName('')
                    }
                  }}
                  className="flex-1 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={handleCreateClient}
                  className="px-2 py-1 text-xs bg-brand-primary text-white rounded hover:bg-brand-primary-light"
                >
                  הוסף
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="w-full flex items-center gap-1 px-2 py-1.5 text-sm text-brand-primary hover:bg-muted/50 rounded"
              >
                <Plus className="w-3 h-3" />
                הוסף לקוח חדש
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
