import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus, Settings, Star, Trash2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { useStatuses, usePriorities, useLabelMutations } from '@/hooks/useLabels'
import { useUpdateMember, useActiveMembers } from '@/hooks/useTeam'
import { useBoards } from '@/hooks/useBoards'
import { useBoardData } from '@/hooks/useBoardData'
import { useAutomations, useAutomationMutations } from '@/hooks/useAutomations'
import UserAvatar from '@/components/common/UserAvatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { GROUP_COLORS, LABEL_COLORS } from '@/lib/constants'
import { endPosition } from '@/lib/positions'
import { cn } from '@/lib/utils'
import type { AutomationAction, Priority, Status } from '@/types'

export default function SettingsPage() {
  const { isAdmin } = useAuth()

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Settings className="h-6 w-6 text-brand-primary" />
        <h1 className="text-2xl font-extrabold">הגדרות</h1>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className={cn('grid w-full', isAdmin ? 'grid-cols-4' : 'grid-cols-1')}>
          <TabsTrigger value="profile">הפרופיל שלי</TabsTrigger>
          {isAdmin && <TabsTrigger value="statuses">סטטוסים</TabsTrigger>}
          {isAdmin && <TabsTrigger value="priorities">עדיפויות</TabsTrigger>}
          {isAdmin && <TabsTrigger value="automations">אוטומציות</TabsTrigger>}
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <ProfileTab />
        </TabsContent>
        {isAdmin && (
          <>
            <TabsContent value="statuses" className="mt-6">
              <LabelsTab kind="statuses" />
            </TabsContent>
            <TabsContent value="priorities" className="mt-6">
              <LabelsTab kind="priorities" />
            </TabsContent>
            <TabsContent value="automations" className="mt-6">
              <AutomationsTab />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}

/* ─── Profile ────────────────────────────────────────────────────────────── */

function ProfileTab() {
  const { profile } = useAuth()
  const updateMember = useUpdateMember()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [color, setColor] = useState(profile?.color ?? GROUP_COLORS[0])

  // Profile loads async — sync form state once it arrives.
  useEffect(() => {
    if (profile) {
      setName(profile.full_name)
      setColor(profile.color)
    }
  }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [pw1, setPw1] = useState('')
  const [pw2, setPw2] = useState('')
  const [savingPw, setSavingPw] = useState(false)

  const saveProfile = async () => {
    if (!profile || !name.trim()) return
    try {
      await updateMember.mutateAsync({ id: profile.id, full_name: name.trim(), color })
      toast.success('הפרופיל נשמר — ייכנס לתוקף מלא ברענון')
    } catch {
      toast.error('השמירה נכשלה')
    }
  }

  const savePassword = async () => {
    if (pw1.length < 8) return toast.error('סיסמה באורך 8 תווים לפחות')
    if (pw1 !== pw2) return toast.error('הסיסמאות לא תואמות')
    setSavingPw(true)
    const { error } = await supabase.auth.updateUser({ password: pw1 })
    setSavingPw(false)
    if (error) toast.error('עדכון הסיסמה נכשל')
    else {
      toast.success('הסיסמה עודכנה')
      setPw1(''); setPw2('')
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 font-bold">פרטים אישיים</h2>
        <div className="flex items-start gap-6">
          <UserAvatar user={{ full_name: name || '?', color }} size="lg" />
          <div className="flex-1 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">שם מלא</Label>
              <Input id="fullName" value={name} onChange={(e) => setName(e.target.value)} className="max-w-sm" />
            </div>
            <div className="space-y-2">
              <Label>צבע אישי (לאווטאר)</Label>
              <div className="flex flex-wrap gap-2">
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={cn('h-6 w-6 rounded-full transition-transform hover:scale-110', color === c && 'ring-2 ring-foreground ring-offset-2')}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <Button onClick={saveProfile} disabled={updateMember.isPending || !name.trim()}>שמירה</Button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 font-bold">שינוי סיסמה</h2>
        <div className="grid max-w-sm gap-4">
          <div className="space-y-2">
            <Label htmlFor="pw1">סיסמה חדשה</Label>
            <Input id="pw1" type="password" value={pw1} onChange={(e) => setPw1(e.target.value)} dir="ltr" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw2">אימות סיסמה</Label>
            <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} dir="ltr" />
          </div>
          <Button onClick={savePassword} disabled={savingPw || !pw1} className="w-fit">עדכון סיסמה</Button>
        </div>
      </section>
    </div>
  )
}

/* ─── Labels (statuses / priorities) ─────────────────────────────────────── */

function LabelsTab({ kind }: { kind: 'statuses' | 'priorities' }) {
  const statusesQ = useStatuses()
  const prioritiesQ = usePriorities()
  const labels: (Status | Priority)[] = (kind === 'statuses' ? statusesQ.data : prioritiesQ.data) ?? []
  const { create, update, remove, setDefault } = useLabelMutations(kind)
  const [newName, setNewName] = useState('')
  const isStatuses = kind === 'statuses'

  const sorted = useMemo(() => [...labels].sort((a, b) => a.position - b.position), [labels])

  const add = async () => {
    const name = newName.trim()
    if (!name) return
    try {
      await create.mutateAsync({
        name,
        color: LABEL_COLORS[labels.length % LABEL_COLORS.length],
        position: endPosition(labels),
      })
      setNewName('')
    } catch {
      toast.error('ההוספה נכשלה')
    }
  }

  const move = (idx: number, dir: -1 | 1) => {
    const other = sorted[idx + dir]
    const cur = sorted[idx]
    if (!other) return
    // Swap positions — simple and stable for short lists.
    update.mutate({ id: cur.id, position: other.position })
    update.mutate({ id: other.id, position: cur.position })
  }

  const del = async (id: string) => {
    try {
      await remove.mutateAsync(id)
      toast.success('נמחק')
    } catch {
      toast.error(isStatuses
        ? 'הסטטוס בשימוש במשימות או באוטומציות — העבירו אותן קודם'
        : 'העדיפות בשימוש במשימות — העבירו אותן קודם')
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold">{isStatuses ? 'סטטוסים' : 'עדיפויות'}</h2>
        <p className="text-xs text-muted-foreground">
          {isStatuses ? 'משותפים לכל הלוחות · "מסמן סיום" קובע מתי משימה נחשבת גמורה' : 'משותפות לכל הלוחות'}
        </p>
      </div>
      <div className="space-y-2">
        {sorted.map((label, idx) => (
          <div key={label.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
            {/* color picker */}
            <Popover>
              <PopoverTrigger
                render={<button className="h-6 w-6 flex-shrink-0 rounded-md transition-transform hover:scale-110" style={{ backgroundColor: label.color }} />}
              />
              <PopoverContent className="grid w-auto grid-cols-5 gap-1.5 p-2" dir="rtl">
                {LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => update.mutate({ id: label.id, color: c })}
                    className="flex h-6 w-6 items-center justify-center rounded-md transition-transform hover:scale-110"
                    style={{ backgroundColor: c }}
                  >
                    {label.color === c && <Check className="h-3 w-3 text-white" />}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
            {/* name */}
            <InlineName
              value={label.name}
              onCommit={(name) => update.mutate({ id: label.id, name })}
            />
            {/* default star */}
            <button
              title="ברירת מחדל למשימות חדשות"
              onClick={() => !label.is_default && setDefault.mutate(label.id)}
              className={cn('rounded p-1 transition-colors', label.is_default ? 'text-brand-accent' : 'text-muted-foreground/30 hover:text-muted-foreground')}
            >
              <Star className="h-4 w-4" fill={label.is_default ? 'currentColor' : 'none'} />
            </button>
            {/* is_done */}
            {isStatuses && (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                מסמן סיום
                <Switch
                  checked={(label as Status).is_done}
                  onCheckedChange={(v) => update.mutate({ id: label.id, is_done: v })}
                />
              </label>
            )}
            {/* reorder */}
            <div className="mr-auto flex items-center">
              <button disabled={idx === 0} onClick={() => move(idx, -1)} className="rounded p-1 text-muted-foreground/50 hover:text-foreground disabled:opacity-20">
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button disabled={idx === sorted.length - 1} onClick={() => move(idx, 1)} className="rounded p-1 text-muted-foreground/50 hover:text-foreground disabled:opacity-20">
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => del(label.id)} className="rounded p-1 text-muted-foreground/50 transition-colors hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      {/* add */}
      <div className="mt-4 flex items-center gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder={isStatuses ? 'סטטוס חדש...' : 'עדיפות חדשה...'}
          className="h-9 max-w-xs text-sm"
        />
        <Button size="sm" onClick={add} disabled={!newName.trim()} className="gap-1">
          <Plus className="h-4 w-4" /> הוספה
        </Button>
      </div>
    </div>
  )
}

function InlineName({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const t = draft.trim()
        if (t && t !== value) onCommit(t)
        else setDraft(value)
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className="w-40 rounded bg-transparent px-1 py-0.5 text-sm font-medium focus:bg-secondary focus:outline-none"
    />
  )
}

/* ─── Automations ────────────────────────────────────────────────────────── */

const ACTION_LABELS: Record<AutomationAction, string> = {
  move_to_group: 'העבר לקבוצה',
  archive: 'העבר לארכיון',
  notify: 'שלח התראה ל…',
}

function AutomationsTab() {
  const { data: boards = [] } = useBoards()
  const [boardId, setBoardId] = useState<string | undefined>(undefined)
  const effectiveBoardId = boardId ?? boards[0]?.id

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold">
          <Zap className="h-4 w-4 text-brand-accent-dark" />
          אוטומציות
        </h2>
        <Select value={effectiveBoardId ?? ''} onValueChange={(v) => setBoardId(v ?? undefined)}>
          <SelectTrigger className="h-9 w-56 text-sm">
            <SelectValue>{boards.find((b) => b.id === effectiveBoardId)?.name ?? 'בחרו לוח'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {boards.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: b.color }} />
                  {b.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {effectiveBoardId ? (
        <BoardAutomations key={effectiveBoardId} boardId={effectiveBoardId} />
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">צרו לוח קודם כדי להגדיר אוטומציות</p>
      )}
    </div>
  )
}

function BoardAutomations({ boardId }: { boardId: string }) {
  const { data: automations = [] } = useAutomations(boardId)
  const { create, toggle, remove } = useAutomationMutations(boardId)
  const { data: boardData } = useBoardData(boardId)
  const { data: statuses = [] } = useStatuses()
  const { data: members = [] } = useActiveMembers()

  const [whenStatus, setWhenStatus] = useState('')
  const [action, setAction] = useState<AutomationAction>('move_to_group')
  const [target, setTarget] = useState('')

  const groups = boardData?.groups ?? []
  const statusById = new Map(statuses.map((s) => [s.id, s]))
  const groupById = new Map(groups.map((g) => [g.id, g]))
  const memberById = new Map(members.map((m) => [m.id, m]))

  const describe = (a: typeof automations[number]) => {
    const when = statusById.get(a.when_status_id)?.name ?? '?'
    if (a.action === 'move_to_group') return <>כשהסטטוס הופך ל<b>{when}</b> ← העבר לקבוצה <b>{groupById.get(a.target_group_id ?? '')?.name ?? '?'}</b></>
    if (a.action === 'archive') return <>כשהסטטוס הופך ל<b>{when}</b> ← העבר לארכיון</>
    return <>כשהסטטוס הופך ל<b>{when}</b> ← שלח התראה ל<b>{memberById.get(a.target_user_id ?? '')?.full_name ?? '?'}</b></>
  }

  const submit = async () => {
    if (!whenStatus) return toast.error('בחרו סטטוס מפעיל')
    if (action !== 'archive' && !target) return toast.error('בחרו יעד לפעולה')
    try {
      await create.mutateAsync({
        when_status_id: whenStatus,
        action,
        target_group_id: action === 'move_to_group' ? target : null,
        target_user_id: action === 'notify' ? target : null,
      })
      toast.success('האוטומציה נוצרה')
      setWhenStatus(''); setTarget('')
    } catch {
      toast.error('היצירה נכשלה')
    }
  }

  return (
    <div>
      <div className="space-y-2">
        {automations.map((a) => (
          <div key={a.id} className={cn('flex items-center gap-3 rounded-lg border border-border px-4 py-3', !a.is_active && 'opacity-50')}>
            <Zap className="h-4 w-4 flex-shrink-0 text-brand-accent-dark" />
            <p className="min-w-0 flex-1 text-sm">{describe(a)}</p>
            <Switch checked={a.is_active} onCheckedChange={(v) => toggle.mutate({ id: a.id, is_active: v })} />
            <button onClick={() => remove.mutate(a.id)} className="rounded p-1 text-muted-foreground/50 transition-colors hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {automations.length === 0 && (
          <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
            אין אוטומציות בלוח הזה עדיין — הוסיפו את הראשונה למטה
          </p>
        )}
      </div>

      {/* builder */}
      <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg bg-secondary/60 p-3 text-sm">
        <span>כשהסטטוס הופך ל־</span>
        <Select value={whenStatus} onValueChange={(v) => setWhenStatus(v ?? '')}>
          <SelectTrigger className="h-8 w-36 bg-card text-sm">
            <SelectValue>{statuses.find((s) => s.id === whenStatus)?.name ?? 'סטטוס'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {statuses.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>←</span>
        <Select value={action} onValueChange={(v) => { if (v) { setAction(v as AutomationAction); setTarget('') } }}>
          <SelectTrigger className="h-8 w-40 bg-card text-sm">
            <SelectValue>{ACTION_LABELS[action]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(ACTION_LABELS) as AutomationAction[]).map((a) => (
              <SelectItem key={a} value={a}>{ACTION_LABELS[a]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {action === 'move_to_group' && (
          <Select value={target} onValueChange={(v) => setTarget(v ?? '')}>
            <SelectTrigger className="h-8 w-36 bg-card text-sm">
              <SelectValue>{groups.find((g) => g.id === target)?.name ?? 'קבוצה'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  <span className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                    {g.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {action === 'notify' && (
          <Select value={target} onValueChange={(v) => setTarget(v ?? '')}>
            <SelectTrigger className="h-8 w-36 bg-card text-sm">
              <SelectValue>{members.find((m) => m.id === target)?.full_name ?? 'חבר צוות'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button size="sm" onClick={submit} className="mr-auto gap-1">
          <Plus className="h-4 w-4" /> יצירה
        </Button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        💡 בנוסף, המערכת שולחת אוטומטית: התראה על הקצאת משימה, על שינוי סטטוס, על תגובה חדשה,
        ותזכורת בבוקר יום הדדליין (ולמחרת, אם פוספס).
      </p>
    </div>
  )
}
