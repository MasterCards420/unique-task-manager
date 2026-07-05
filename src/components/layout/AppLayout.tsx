import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { BoardProvider } from '@/contexts/BoardContext'
import { cn } from '@/lib/utils'

export default function AppLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  return (
    <BoardProvider>
      <div className="min-h-screen bg-background" dir="rtl">
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        />

        <div
          className={cn(
            'transition-all duration-300',
            isSidebarCollapsed ? 'mr-16' : 'mr-60'
          )}
        >
          <Header />
          <main className="pt-4 px-0">
            <Outlet />
          </main>
        </div>
      </div>
    </BoardProvider>
  )
}
