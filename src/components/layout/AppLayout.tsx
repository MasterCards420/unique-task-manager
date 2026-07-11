import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Hourglass, LogOut } from 'lucide-react'
import Sidebar from './Sidebar'
import Header from './Header'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Signed up but not yet approved by an admin. */
function PendingApproval() {
  const { profile, signOut } = useAuth()
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" dir="rtl">
      <div className="mx-4 w-full max-w-md rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-brand-accent/15">
          <Hourglass className="h-7 w-7 text-brand-accent-dark" />
        </div>
        <h1 className="text-xl font-bold">ההרשמה התקבלה, {profile?.full_name} 👋</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          החשבון ממתין לאישור של מנהל המערכת.
          <br />
          ברגע שיאושר — המסך הזה ייפתח לבד, אין צורך לרענן.
        </p>
        <Button variant="outline" className="mt-8 gap-2" onClick={signOut}>
          <LogOut className="h-4 w-4" />
          התנתקות
        </Button>
      </div>
    </div>
  )
}

export default function AppLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const { isPending } = useAuth()

  if (isPending) return <PendingApproval />

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggle={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />
      <div
        className={cn(
          'flex min-h-screen flex-col transition-all duration-300',
          isSidebarCollapsed ? 'mr-[68px]' : 'mr-64'
        )}
      >
        <Header />
        <main className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
