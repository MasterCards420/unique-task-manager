import { useState } from 'react'
import { NavLink, useNavigate, useParams } from 'react-router-dom'
import {
  Home,
  Building2,
  Users,
  Archive,
  Settings,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  ChevronsRight,
  ChevronsLeft,
  LayoutGrid,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useBoards, useBoardMutations } from '@/hooks/useBoards'
import { GROUP_COLORS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import type { Board } from '@/types'

function navItemClass(isActive: boolean, collapsed: boolean) {
  return cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors w-full',
    collapsed && 'justify-center px-2',
    isActive
      ? 'bg-white/10 text-white font-medium shadow-[inset_2px_0_0_0_#c9a84c]'
      : 'text-sidebar-foreground/80 hover:bg-white/5 hover:text-white'
  )
}

export default function Sidebar({ isCollapsed, onToggle }: { isCollapsed: boolean; onToggle: () => void }) {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const { boardId } = useParams()
  const { data: boards = [] } = useBoards()
  const { create, update, remove } = useBoardMutations()

  const [boardDialog, setBoardDialog] = useState<{ mode: 'create' } | { mode: 'rename'; board: Board } | null>(null)
  const [boardName, setBoardName] = useState('')
  const [boardColor, setBoardColor] = useState<string>(GROUP_COLORS[0])
  const [confirmDelete, setConfirmDelete] = useState<Board | null>(null)

  const openCreate = () => {
    setBoardName('')
    setBoardColor(GROUP_COLORS[boards.length % GROUP_COLORS.length])
    setBoardDialog({ mode: 'create' })
  }

  const openRename = (board: Board) => {
    setBoardName(board.name)
    setBoardColor(board.color)
    setBoardDialog({ mode: 'rename', board })
  }

  const submitBoard = async () => {
    const name = boardName.trim()
    if (!name) return
    try {
      if (boardDialog?.mode === 'create') {
        const board = await create.mutateAsync({ name, color: boardColor })
        navigate(`/boards/${board.id}`)
      } else if (boardDialog?.mode === 'rename') {
        await update.mutateAsync({ id: boardDialog.board.id, name, color: boardColor })
      }
      setBoardDialog(null)
    } catch {
      toast.error('הפעולה נכשלה')
    }
  }

  const archiveBoard = async (board: Board) => {
    await update.mutateAsync({ id: board.id, is_archived: true })
    toast.success(`הלוח "${board.name}" הועבר לארכיון`)
    if (boardId === board.id) navigate('/')
  }

  const deleteBoard = async () => {
    if (!confirmDelete) return
    try {
      await remove.mutateAsync(confirmDelete.id)
      toast.success('הלוח נמחק לצמיתות')
      if (boardId === confirmDelete.id) navigate('/')
      setConfirmDelete(null)
    } catch {
      toast.error('מחיקת הלוח נכשלה')
    }
  }

  return (
    <aside
      className={cn(
        'fixed right-0 top-0 z-40 flex h-screen flex-col text-sidebar-foreground transition-all duration-300',
        'bg-[linear-gradient(180deg,#16283f_0%,#1e3a5f_100%)]',
        isCollapsed ? 'w-[68px]' : 'w-64'
      )}
    >
      {/* Logo */}
      <button
        onClick={() => navigate('/')}
        className="flex h-16 items-center gap-3 border-b border-white/10 px-4 text-right"
      >
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-brand-accent shadow-[0_2px_8px_rgba(201,168,76,0.4)]">
          <span className="text-sm font-extrabold text-brand-primary">UT</span>
        </div>
        {!isCollapsed && (
          <div className="leading-tight">
            <div className="font-bold text-white">Unique Tasks</div>
            <div className="text-[11px] text-white/50">יוניק גרופ</div>
          </div>
        )}
      </button>

      {/* Main nav */}
      <nav className="space-y-0.5 px-3 pt-4">
        <NavLink to="/" end className={({ isActive }) => navItemClass(isActive, isCollapsed)}>
          <Home className="h-[18px] w-[18px] flex-shrink-0" />
          {!isCollapsed && <span>העבודה שלי</span>}
        </NavLink>
        <NavLink to="/clients" className={({ isActive }) => navItemClass(isActive, isCollapsed)}>
          <Building2 className="h-[18px] w-[18px] flex-shrink-0" />
          {!isCollapsed && <span>לקוחות</span>}
        </NavLink>
        <NavLink to="/team" className={({ isActive }) => navItemClass(isActive, isCollapsed)}>
          <Users className="h-[18px] w-[18px] flex-shrink-0" />
          {!isCollapsed && <span>צוות</span>}
        </NavLink>
        <NavLink to="/archive" className={({ isActive }) => navItemClass(isActive, isCollapsed)}>
          <Archive className="h-[18px] w-[18px] flex-shrink-0" />
          {!isCollapsed && <span>ארכיון</span>}
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => navItemClass(isActive, isCollapsed)}>
          <Settings className="h-[18px] w-[18px] flex-shrink-0" />
          {!isCollapsed && <span>הגדרות</span>}
        </NavLink>
      </nav>

      {/* Boards */}
      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        <div className={cn('flex items-center justify-between px-4 pb-1', isCollapsed && 'justify-center px-0')}>
          {!isCollapsed && (
            <span className="text-[11px] font-bold uppercase tracking-widest text-brand-accent/90">
              לוחות
            </span>
          )}
          <button
            onClick={openCreate}
            className="rounded-md p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            title="לוח חדש"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-2">
          {boards.map((board) => {
            const isActive = boardId === board.id
            return (
              <div key={board.id} className="group relative">
                <NavLink
                  to={`/boards/${board.id}`}
                  className={navItemClass(isActive, isCollapsed)}
                  title={board.name}
                >
                  <LayoutGrid
                    className="h-[18px] w-[18px] flex-shrink-0"
                    style={{ color: board.color }}
                    fill={isActive ? board.color : 'transparent'}
                  />
                  {!isCollapsed && <span className="truncate pl-5">{board.name}</span>}
                </NavLink>
                {!isCollapsed && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<button className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-white/0 transition-colors hover:bg-white/10 group-hover:text-white/70" />}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuItem onClick={() => openRename(board)}>
                        <Pencil className="ml-2 h-4 w-4" /> שינוי שם וצבע
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => archiveBoard(board)}>
                        <Archive className="ml-2 h-4 w-4" /> העברה לארכיון
                      </DropdownMenuItem>
                      {isAdmin && (
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setConfirmDelete(board)}
                        >
                          <Trash2 className="ml-2 h-4 w-4" /> מחיקה לצמיתות
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )
          })}
          {!isCollapsed && boards.length === 0 && (
            <button
              onClick={openCreate}
              className="w-full rounded-lg border border-dashed border-white/20 px-3 py-3 text-sm text-white/50 transition-colors hover:border-brand-accent/50 hover:text-white/80"
            >
              + צרו את הלוח הראשון
            </button>
          )}
        </div>
      </div>

      {/* Collapse */}
      <button
        onClick={onToggle}
        className="flex h-11 items-center justify-center border-t border-white/10 text-white/50 transition-colors hover:bg-white/5 hover:text-white"
      >
        {isCollapsed ? <ChevronsLeft className="h-4 w-4" /> : <ChevronsRight className="h-4 w-4" />}
      </button>

      {/* Create/Rename board dialog */}
      <Dialog open={!!boardDialog} onOpenChange={(o) => !o && setBoardDialog(null)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{boardDialog?.mode === 'create' ? 'לוח חדש' : 'עריכת לוח'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              autoFocus
              placeholder="שם הלוח, למשל: קמפיינים / קריאייטיב / אתרים"
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitBoard()}
            />
            <div className="flex flex-wrap gap-2">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setBoardColor(c)}
                  className={cn(
                    'h-7 w-7 rounded-full transition-transform hover:scale-110',
                    boardColor === c && 'ring-2 ring-foreground ring-offset-2'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setBoardDialog(null)}>ביטול</Button>
            <Button onClick={submitBoard} disabled={!boardName.trim() || create.isPending || update.isPending}>
              {boardDialog?.mode === 'create' ? 'יצירה' : 'שמירה'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm hard delete */}
      <Dialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>מחיקת הלוח "{confirmDelete?.name}"</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            כל המשימות, התגובות והקבצים בלוח יימחקו לצמיתות. אם רוצים רק להוריד אותו מהעין — עדיף ארכיון.
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>ביטול</Button>
            <Button variant="destructive" onClick={deleteBoard}>מחיקה לצמיתות</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  )
}
