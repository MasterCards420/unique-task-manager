import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { initials } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Profile } from '@/types'

export default function UserAvatar({
  user,
  size = 'md',
  className,
}: {
  user: Pick<Profile, 'full_name' | 'color'> | null | undefined
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const dims = size === 'sm' ? 'h-6 w-6 text-[10px]' : size === 'lg' ? 'h-10 w-10 text-sm' : 'h-8 w-8 text-xs'
  return (
    <Avatar className={cn(dims, className)}>
      <AvatarFallback
        className="font-semibold text-white"
        style={{ backgroundColor: user?.color ?? '#c4c4c4' }}
      >
        {user ? initials(user.full_name) : '?'}
      </AvatarFallback>
    </Avatar>
  )
}
