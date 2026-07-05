import { createContext, useContext, useState } from 'react'
import { useAuth } from './AuthContext'
import type { ReactNode } from 'react'

interface BoardContextType {
  selectedBoardUserId: string | null
  setSelectedBoardUserId: (id: string) => void
}

const BoardContext = createContext<BoardContextType | null>(null)

export function BoardProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [selectedBoardUserId, setSelectedBoardUserId] = useState<string | null>(
    user?.id ?? null
  )

  return (
    <BoardContext.Provider value={{ selectedBoardUserId, setSelectedBoardUserId }}>
      {children}
    </BoardContext.Provider>
  )
}

export function useBoard() {
  const context = useContext(BoardContext)
  if (!context) {
    throw new Error('useBoard must be used within a BoardProvider')
  }
  return context
}
