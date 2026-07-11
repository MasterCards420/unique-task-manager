import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type Mode = 'signin' | 'signup'

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    if (mode === 'signin') {
      const { error } = await signIn(email, password)
      if (error) setError('אימייל או סיסמה שגויים')
      else navigate('/')
    } else {
      if (fullName.trim().length < 2) {
        setError('איך קוראים לך? השם יוצג לכל הצוות')
        setIsLoading(false)
        return
      }
      if (password.length < 8) {
        setError('סיסמה באורך 8 תווים לפחות')
        setIsLoading(false)
        return
      }
      const { error } = await signUp(email, password, fullName.trim())
      if (error) {
        setError(error.message.includes('already registered')
          ? 'האימייל הזה כבר רשום — נסו להתחבר'
          : 'ההרשמה נכשלה — נסו שוב')
      } else {
        navigate('/')
      }
    }
    setIsLoading(false)
  }

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[linear-gradient(160deg,#16283f_0%,#1e3a5f_55%,#2a4f7f_100%)] px-4"
      dir="rtl"
    >
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-white/10 bg-card p-8 shadow-2xl">
          {/* Logo */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-primary shadow-[0_4px_16px_rgba(30,58,95,0.35)]">
              <span className="text-lg font-extrabold text-brand-accent">UT</span>
            </div>
            <h1 className="text-2xl font-extrabold text-foreground">Unique Tasks</h1>
            <p className="mt-1 text-sm text-muted-foreground">ניהול המשימות של יוניק גרופ</p>
          </div>

          {/* Mode toggle */}
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-secondary p-1">
            {(['signin', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError('') }}
                className={cn(
                  'rounded-md py-1.5 text-sm font-medium transition-all',
                  mode === m ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                )}
              >
                {m === 'signin' ? 'התחברות' : 'הרשמה'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-2">
                <Label htmlFor="fullName">שם מלא</Label>
                <Input
                  id="fullName"
                  placeholder="השם שיוצג לצוות"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">אימייל</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
                className="text-left"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">סיסמה</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
                className="text-left"
              />
            </div>

            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-center text-sm text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'רגע...' : mode === 'signin' ? 'התחברות' : 'הרשמה'}
            </Button>

            {mode === 'signup' && (
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                אחרי ההרשמה החשבון ימתין לאישור מנהל — תקבלו גישה ברגע שיאושר.
              </p>
            )}
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-white/40">Unique Group · כלי פנימי</p>
      </div>
    </div>
  )
}
