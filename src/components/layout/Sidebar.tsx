import { useNavigate, useLocation } from 'react-router-dom'
import {
  Settings,
  Building2,
  Users,
  LayoutDashboard,
  Archive,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useBoard } from '@/contexts/BoardContext'
import { useTeam } from '@/hooks/useTeam'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface SidebarProps {
  isCollapsed: boolean
  onToggle: () => void
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
}

export default function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
  const { isAdmin } = useAuth()
  const { selectedBoardUserId, setSelectedBoardUserId } = useBoard()
  const { data: members = [] } = useTeam()
  const navigate = useNavigate()
  const location = useLocation()

  const activeMembers = members.filter((m) => m.is_active)

  const handleBoardClick = (memberId: string) => {
    setSelectedBoardUserId(memberId)
    if (location.pathname !== '/') {
      navigate('/')
    }
  }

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

      {/* Board List */}
      <div className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {!isCollapsed && (
          <div className="px-3 py-1.5 text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
            לוחות
          </div>
        )}
        {activeMembers.map((member) => {
          const isSelected = selectedBoardUserId === member.id && location.pathname === '/'
          return (
            <button
              key={member.id}
              onClick={() => handleBoardClick(member.id)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-sm',
                isSelected
                  ? 'bg-sidebar-accent text-sidebar-active font-medium'
                  : 'text-sidebar-foreground hover:bg-sidebar-hover'
              )}
            >
              <Avatar className="h-7 w-7 flex-shrink-0">
                <AvatarFallback
                  className={cn(
                    'text-[10px] font-medium',
                    isSelected
                      ? 'bg-brand-primary text-white'
                      : 'bg-sidebar-hover text-sidebar-foreground'
                  )}
                >
                  {getInitials(member.full_name)}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <span className="whitespace-nowrap truncate">{member.full_name}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Bottom: Settings + Collapse */}
      <div className="border-t border-sidebar-border">
        {/* Settings Gear */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div
              role="button"
              tabIndex={0}
              className="w-full flex items-center gap-3 px-5 py-3 hover:bg-sidebar-hover transition-colors text-sm text-sidebar-foreground cursor-pointer"
            >
              <Settings className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span>הגדרות</span>}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="left" align="end" className="min-w-[160px]">
            <DropdownMenuItem onClick={() => navigate('/clients')}>
              <Building2 className="w-4 h-4 ml-2" />
              לקוחות
            </DropdownMenuItem>
            {isAdmin && (
              <>
                <DropdownMenuItem onClick={() => navigate('/team')}>
                  <Users className="w-4 h-4 ml-2" />
                  צוות
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                  <LayoutDashboard className="w-4 h-4 ml-2" />
                  לוח בקרה
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem onClick={() => navigate('/archive')}>
              <Archive className="w-4 h-4 ml-2" />
              ארכיון
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Collapse toggle */}
        <button
          onClick={onToggle}
          className="w-full h-12 flex items-center justify-center border-t border-sidebar-border hover:bg-sidebar-hover transition-colors"
        >
          {isCollapsed ? (
            <ChevronRight className="w-5 h-5" />
          ) : (
            <ChevronLeft className="w-5 h-5" />
          )}
        </button>
      </div>
    </aside>
  )
}
