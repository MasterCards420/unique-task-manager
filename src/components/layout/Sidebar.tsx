import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  ListTodo,
  Building2,
  Users,
  Archive,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

interface SidebarProps {
  isCollapsed: boolean
  onToggle: () => void
}

const navItems = [
  { to: '/', icon: ListTodo, label: 'המשימות שלי' },
  { to: '/clients', icon: Building2, label: 'לקוחות' },
  { to: '/team', icon: Users, label: 'צוות' },
  { to: '/dashboard', icon: LayoutDashboard, label: 'לוח בקרה', adminOnly: true },
  { to: '/archive', icon: Archive, label: 'ארכיון' },
]

export default function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
  const { isAdmin } = useAuth()

  return (
    <aside
      className={cn(
        'fixed right-0 top-0 h-screen bg-sidebar text-sidebar-foreground transition-all duration-300 z-40 flex flex-col',
        isCollapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Logo */}
      <div className="h-16 flex items-center px-4 border-b border-sidebar-border">
        <div className="w-8 h-8 bg-brand-accent rounded-lg flex items-center justify-center flex-shrink-0">
          <span className="text-sm font-bold text-brand-primary">UG</span>
        </div>
        {!isCollapsed && (
          <span className="mr-3 font-semibold text-lg whitespace-nowrap">יוניק גרופ</span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 space-y-1">
        {navItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-sm',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-active font-medium'
                    : 'text-sidebar-foreground hover:bg-sidebar-hover'
                )
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span className="whitespace-nowrap">{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="h-12 flex items-center justify-center border-t border-sidebar-border hover:bg-sidebar-hover transition-colors"
      >
        {isCollapsed ? (
          <ChevronRight className="w-5 h-5" />
        ) : (
          <ChevronLeft className="w-5 h-5" />
        )}
      </button>
    </aside>
  )
}
