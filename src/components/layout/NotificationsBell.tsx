import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { he } from 'date-fns/locale'
import { useNotifications, useNotificationMutations, notificationText } from '@/hooks/useNotifications'
import { useTeam } from '@/hooks/useTeam'
import UserAvatar from '@/components/common/UserAvatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { AppNotification } from '@/types'

export default function NotificationsBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { data: notifications = [] } = useNotifications()
  const { data: team = [] } = useTeam()
  const { markRead, markAllRead } = useNotificationMutations()

  const unread = notifications.filter((n) => !n.read_at).length

  const openNotification = (n: AppNotification) => {
    if (!n.read_at) markRead.mutate(n.id)
    setOpen(false)
    if (n.board_id && n.task_id) {
      navigate(`/boards/${n.board_id}?task=${n.task_id}`)
    } else if (n.board_id) {
      navigate(`/boards/${n.board_id}`)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            title="התראות"
          />
        }
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -left-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-danger px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0" dir="rtl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="font-bold">התראות</span>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs text-muted-foreground"
              onClick={() => markAllRead.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              סמן הכל כנקרא
            </Button>
          )}
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              <Bell className="mx-auto mb-3 h-8 w-8 opacity-30" />
              שקט תעשייתי — אין התראות
            </div>
          ) : (
            notifications.map((n) => {
              const actor = team.find((m) => m.id === n.actor_id)
              return (
                <button
                  key={n.id}
                  onClick={() => openNotification(n)}
                  className={cn(
                    'flex w-full items-start gap-3 border-b border-border/60 px-4 py-3 text-right transition-colors hover:bg-secondary/60',
                    !n.read_at && 'bg-brand-info/5'
                  )}
                >
                  {actor ? (
                    <UserAvatar user={actor} size="sm" className="mt-0.5 flex-shrink-0" />
                  ) : (
                    <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand-accent/20 text-xs">🤖</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug">{notificationText(n)}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {n.payload.board_name && <>{n.payload.board_name} · </>}
                      {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: he })}
                    </span>
                  </span>
                  {!n.read_at && <span className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-brand-info" />}
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
