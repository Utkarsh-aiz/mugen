import React, { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileWarning,
  Filter,
  FolderKanban,
  History,
  ListChecks,
  Lock,
  Mic,
  PackagePlus,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { detectRuntimePlatform } from '../../services/notifications'
import type { DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import type {
  ReminderFilterPreset,
  ReminderItem,
  ReminderPriority,
  RemindersStore,
  ReminderViewMode,
} from '../../types/reminders'
import { soundEngine, type AudioPermissionState } from '../../utils/audioEngine'
import { getTodayParts } from '../../utils/calendar'
import {
  addDaysCalendar,
  getReminderDueUtcMs,
  importRemindersFromIcs,
  parseQuickReminderInput,
  spawnNextReminderOccurrence,
  exportRemindersToIcs,
} from '../../utils/reminderRecurrence'
import {
  computeSubscriptionAnnualCost,
  computeRemindersAnalytics,
  getReminderAmount,
  isReminderOverdue,
} from '../../utils/remindersStats'
import {
  STARTER_PACKS,
  createRemId,
  hashVaultPin,
  makeAlertStages,
  remindersToCsv,
} from '../../utils/remindersStorage'
import { ReminderCard } from './ReminderCard'
import { ReminderModal } from './ReminderModal'
import { RemindersCalendarView } from './RemindersCalendarView'
import { RemindersSettingsModal } from './RemindersSettingsModal'
import { RemindersStatsPanel } from './RemindersStatsPanel'

interface RemindersTabProps {
  store: RemindersStore
  tasks: TaskItem[]
  goals: GoalItem[]
  habits: DailyHabit[]
  notes: NotePage[]
  onChangeStore: (updater: (prev: RemindersStore) => RemindersStore) => void
  onStartFocusReminder: (reminder: ReminderItem) => void
  onTestAlarmIn10s: () => void
  onTestEverythingNow: () => void
  onNotify: (msg: string, onUndo?: () => void) => void
  externalNewOpen?: boolean
  onClearExternalNew?: () => void
  externalSelectedId?: string | null
  onClearExternalSelected?: () => void
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs)
  const totalMin = Math.floor(diff / 60_000)
  const days = Math.floor(totalMin / 1440)
  const hrs = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60
  if (days > 0) return `in ${days}d ${hrs}h`
  if (hrs > 0) return `in ${hrs}h ${mins}m`
  if (mins > 0) return `in ${mins}m`
  return 'due now'
}

export const RemindersTab: React.FC<RemindersTabProps> = ({
  store,
  tasks,
  goals,
  habits,
  notes,
  onChangeStore,
  onStartFocusReminder,
  onTestAlarmIn10s,
  onTestEverythingNow,
  onNotify,
  externalNewOpen,
  onClearExternalNew,
  externalSelectedId,
  onClearExternalSelected,
}) => {
  const [view, setView] = useState<ReminderViewMode>('today')
  const [quickText, setQuickText] = useState('')
  const [voiceListening, setVoiceListening] = useState(false)
  const [editingReminder, setEditingReminder] = useState<ReminderItem | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [prefillDate, setPrefillDate] = useState<string | undefined>(undefined)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [packsOpen, setPacksOpen] = useState(false)

  // Search & filters
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState<string>('all')
  const [filterPrio, setFilterPrio] = useState<ReminderPriority | 'all'>('all')
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'overdue' | 'completed' | 'skipped'>('all')
  const [filterTag, setFilterTag] = useState('')
  const [sortBy, setSortBy] = useState<'date' | 'priority' | 'amount'>('date')
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // Mark-Paid modal state for financial reminders
  const [payPromptRem, setPayPromptRem] = useState<ReminderItem | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('UPI')
  const [payRef, setPayRef] = useState('')

  // Vault PIN state
  const [vaultUnlocked, setVaultUnlocked] = useState(false)
  const [vaultPinInput, setVaultPinInput] = useState('')

  // Autoplay audio permission state
  const [audioState, setAudioState] = useState<AudioPermissionState>(() =>
    soundEngine.getAudioState(),
  )
  const [nowMs, setNowMs] = useState(() => Date.now())

  const extSelectedHit = externalSelectedId
    ? store.reminders.find((r) => r.id === externalSelectedId && !r.deletedAt) ?? null
    : null
  const effectiveModalOpen = modalOpen || Boolean(externalNewOpen) || Boolean(extSelectedHit)
  const effectiveEditingReminder = externalNewOpen ? null : extSelectedHit ?? editingReminder
  const closeReminderModal = () => {
    setModalOpen(false)
    if (externalNewOpen) onClearExternalNew?.()
    if (externalSelectedId) onClearExternalSelected?.()
  }

  useEffect(() => {
    const unsub = soundEngine.subscribeAudioState(setAudioState)
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => {
      unsub()
      window.clearInterval(id)
    }
  }, [])

  const platform = detectRuntimePlatform()
  const todayKey = getTodayParts(new Date(nowMs)).dateKey
  const tomorrowKey = addDaysCalendar(todayKey, 1)
  const weekEndKey = addDaysCalendar(todayKey, 7)
  const monthEndKey = addDaysCalendar(todayKey, 30)

  const catMap = useMemo(
    () => new Map(store.categories.map((c) => [c.id, c])),
    [store.categories],
  )

  const analytics = useMemo(
    () => computeRemindersAnalytics(store, nowMs),
    [store, nowMs],
  )

  const liveReminders = useMemo(
    () => store.reminders.filter((r) => !r.deletedAt && !r.archived),
    [store.reminders],
  )

  const filteredReminders = useMemo(() => {
    const q = search.trim().toLowerCase()
    const tg = filterTag.trim().toLowerCase().replace(/^#/, '')
    const prioWeight: Record<ReminderPriority, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    }

    return liveReminders
      .filter((r) => {
        if (filterCat !== 'all' && r.categoryId !== filterCat) return false
        if (filterPrio !== 'all' && r.priority !== filterPrio) return false
        if (filterStatus === 'overdue' && !isReminderOverdue(r, nowMs)) return false
        if (filterStatus === 'active' && r.status !== 'active') return false
        if (filterStatus === 'completed' && r.status !== 'completed') return false
        if (filterStatus === 'skipped' && r.status !== 'skipped') return false
        if (tg && !r.tags.some((t) => t.toLowerCase().includes(tg))) return false
        if (q) {
          const catName = catMap.get(r.categoryId)?.name.toLowerCase() ?? ''
          const matches =
            r.title.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            catName.includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q))
          if (!matches) return false
        }
        return true
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
        if (sortBy === 'priority') {
          return prioWeight[b.priority] - prioWeight[a.priority]
        }
        if (sortBy === 'amount') {
          return getReminderAmount(b) - getReminderAmount(a)
        }
        return getReminderDueUtcMs(a) - getReminderDueUtcMs(b)
      })
  }, [
    liveReminders,
    search,
    filterCat,
    filterPrio,
    filterStatus,
    filterTag,
    sortBy,
    catMap,
    nowMs,
  ])

  const nearestUpcoming = useMemo(() => {
    return liveReminders
      .filter((r) => r.status === 'active' && getReminderDueUtcMs(r) >= nowMs - 60_000)
      .sort((a, b) => getReminderDueUtcMs(a) - getReminderDueUtcMs(b))[0] ?? null
  }, [liveReminders, nowMs])

  const finalizeCompletion = (
    rem: ReminderItem,
    paidInfo?: { amount: number; method: string; reference: string },
  ) => {
    const nowIso = new Date().toISOString()
    const wasOnTime = !isReminderOverdue(rem, Date.now())
    const nextPaymentHistory = paidInfo
      ? [
          {
            id: createRemId('pay'),
            paidAtIso: nowIso,
            dueDate: rem.dueDate,
            amount: paidInfo.amount,
            currency: rem.metadata.currency ?? store.settings.currency,
            method: paidInfo.method,
            reference: paidInfo.reference,
          },
          ...rem.paymentHistory,
        ]
      : rem.paymentHistory

    const updated: ReminderItem = {
      ...rem,
      status: rem.status === 'completed' ? 'active' : 'completed',
      completedAt: rem.status === 'completed' ? null : nowIso,
      completedOnTime: rem.status === 'completed' ? null : wasOnTime,
      snoozedUntilIso: null,
      paymentHistory: nextPaymentHistory,
      updatedAt: nowIso,
    }

    const markingDone = updated.status === 'completed'
    const spawned = markingDone
      ? spawnNextReminderOccurrence(rem, createRemId('rem'), nowIso)
      : null

    onChangeStore((prev) => {
      const nextXp = markingDone
        ? prev.gamification.xp + (wasOnTime ? 25 : 10)
        : prev.gamification.xp
      const nextStreak = markingDone
        ? wasOnTime
          ? prev.gamification.currentOnTimeStreak + 1
          : 0
        : prev.gamification.currentOnTimeStreak
      const bestStreak = Math.max(prev.gamification.bestOnTimeStreak, nextStreak)
      const badges = new Set(prev.gamification.earnedBadgeIds)
      if (nextStreak >= 7) badges.add('streak-7-ontime')
      if (paidInfo && wasOnTime) badges.add('early-bird-payer')
      if (rem.categoryId === 'insurance' || rem.categoryId === 'documents') {
        badges.add('renewal-master')
      }

      return {
        ...prev,
        reminders: [
          ...(spawned ? [spawned] : []),
          ...prev.reminders.map((x) => (x.id === rem.id ? updated : x)),
        ],
        gamification: {
          ...prev.gamification,
          xp: nextXp,
          currentOnTimeStreak: nextStreak,
          bestOnTimeStreak: bestStreak,
          earnedBadgeIds: [...badges],
          lastCompletedDateKey: markingDone ? todayKey : prev.gamification.lastCompletedDateKey,
        },
        updatedAt: nowIso,
      }
    })

    if (markingDone) {
      soundEngine.stopReminderAlarm()
      if (paidInfo && rem.recurrence.kind === 'none') {
        onNotify(
          `Paid "${rem.title}"! Want a reminder next month?`,
          () => {
            const nextDate = addDaysCalendar(rem.dueDate, 30)
            const copy: ReminderItem = {
              ...rem,
              id: createRemId('rem'),
              dueDate: nextDate,
              status: 'active',
              completedAt: null,
              paymentHistory: nextPaymentHistory,
              createdAt: nowIso,
              updatedAt: nowIso,
            }
            onChangeStore((prev) => ({
              ...prev,
              reminders: [copy, ...prev.reminders],
              updatedAt: nowIso,
            }))
          },
        )
      } else {
        onNotify(
          spawned
            ? `Done "${rem.title}" — scheduled next occurrence for ${spawned.dueDate} 🎉`
            : `Completed "${rem.title}" 🎉`,
        )
      }
    }
  }

  const handleDoneClick = (rem: ReminderItem) => {
    const amt = getReminderAmount(rem)
    if (
      rem.status !== 'completed' &&
      (amt > 0 || ['bills', 'emi', 'utilities', 'insurance', 'subscriptions'].includes(rem.categoryId))
    ) {
      setPayPromptRem(rem)
      setPayAmount(amt > 0 ? String(amt) : '')
      setPayMethod(rem.metadata.paymentMethod || 'UPI')
      setPayRef('')
      return
    }
    finalizeCompletion(rem)
  }

  const handleSnooze = (rem: ReminderItem, minutes: number) => {
    soundEngine.stopReminderAlarm()
    const until = new Date(Date.now() + minutes * 60_000).toISOString()
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === rem.id
          ? { ...r, snoozedUntilIso: until, updatedAt: nowIso }
          : r,
      ),
      updatedAt: nowIso,
    }))
    onNotify(`Snoozed "${rem.title}" for ${minutes >= 1440 ? '1 day' : `${minutes}m`} 💤`)
  }

  const handleSkip = (rem: ReminderItem) => {
    soundEngine.stopReminderAlarm()
    const nowIso = new Date().toISOString()
    const spawned = spawnNextReminderOccurrence(rem, createRemId('rem'), nowIso)
    onChangeStore((prev) => ({
      ...prev,
      reminders: [
        ...(spawned ? [spawned] : []),
        ...prev.reminders.map((r) =>
          r.id === rem.id ? { ...r, status: 'skipped' as const, updatedAt: nowIso } : r,
        ),
      ],
      updatedAt: nowIso,
    }))
    onNotify(
      spawned
        ? `Skipped occurrence — next scheduled for ${spawned.dueDate}`
        : `Skipped "${rem.title}"`,
    )
  }

  const handleDelete = (id: string) => {
    const snap = store.reminders
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, deletedAt: nowIso, updatedAt: nowIso } : r,
      ),
      updatedAt: nowIso,
    }))
    setModalOpen(false)
    onNotify('Reminder deleted', () =>
      onChangeStore((prev) => ({ ...prev, reminders: snap, updatedAt: new Date().toISOString() })),
    )
  }

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickText.trim()) return
    const parsed = parseQuickReminderInput(
      quickText,
      store.categories,
      store.settings.currency,
    )
    const nowIso = new Date().toISOString()
    const catId = parsed.categoryId ?? 'custom'
    const cat = catMap.get(catId)
    const created: ReminderItem = {
      id: createRemId('rem'),
      title: parsed.title,
      description: '',
      categoryId: catId,
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      allDay: parsed.allDay,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      priority: parsed.priority,
      tags: parsed.tags,
      attachments: [],
      recurrence: parsed.recurrence,
      alerts: makeAlertStages(cat?.defaultAlertOffsetsMin ?? [60, 0]),
      metadata: {
        ...(parsed.amount !== null ? { amount: parsed.amount } : {}),
        currency: parsed.currency ?? store.settings.currency,
      },
      checklist: [],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeStore((prev) => ({
      ...prev,
      reminders: [created, ...prev.reminders],
      updatedAt: nowIso,
    }))
    setQuickText('')
    onNotify(`Added "${created.title}" (${created.dueDate}) 🔔`)
  }

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
      webkitSpeechRecognition?: new () => {
        lang: string
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRec) {
      onNotify('Voice input (Web Speech API) is not supported in this browser.')
      return
    }
    const rec = new SpeechRec()
    rec.lang = 'en-US'
    setVoiceListening(true)
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? ''
      if (transcript) {
        setQuickText((prev) => (prev ? `${prev} ${transcript}` : transcript))
      }
    }
    rec.onerror = () => setVoiceListening(false)
    rec.onend = () => setVoiceListening(false)
    rec.start()
  }

  const handleRescheduleAllOverdue = () => {
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        isReminderOverdue(r, nowMs)
          ? { ...r, dueDate: todayKey, snoozedUntilIso: null, updatedAt: nowIso }
          : r,
      ),
      updatedAt: nowIso,
    }))
    onNotify('Rescheduled all overdue reminders to today 📅')
  }

  const handleDownload = (content: string, filename: string, mime: string) => {
    if (window.desktop?.saveExportFile) {
      const ext = filename.split('.').pop() || 'txt'
      void window.desktop.saveExportFile({
        defaultName: filename,
        filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
        content,
      })
      return
    }
    const blob = new Blob([content], { type: mime })
    const u = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = u
    a.download = filename
    a.click()
    URL.revokeObjectURL(u)
  }

  const overdueList = filteredReminders.filter((r) => isReminderOverdue(r, nowMs))
  const todayList = filteredReminders.filter(
    (r) => r.status === 'active' && !isReminderOverdue(r, nowMs) && r.dueDate === todayKey,
  )
  const next7List = filteredReminders.filter(
    (r) => r.status === 'active' && r.dueDate > todayKey && r.dueDate <= weekEndKey,
  )

  const vaultItems = filteredReminders.filter((r) =>
    ['insurance', 'documents', 'taxes'].includes(r.categoryId),
  )
  const financialItems = filteredReminders.filter((r) =>
    ['bills', 'utilities', 'emi', 'subscriptions', 'insurance'].includes(r.categoryId),
  )

  const vaultRequiresPin = Boolean(store.settings.vaultPinHash) && !vaultUnlocked

  return (
    <div className="space-y-3">
      {/* Platform / Autoplay Banners */}
      {audioState === 'blocked' && (
        <div className="bujo-card px-3 py-2 flex items-center justify-between gap-2 bg-amber-500/15 border-amber-500/40 text-xs">
          <span className="font-bold">
            🔇 Browser audio is suspended — click Enable Sound so alarms can ring!
          </span>
          <button
            type="button"
            onClick={() => void soundEngine.unlockAudio()}
            className="px-3 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
          >
            Enable Sound
          </button>
        </div>
      )}

      {/* Top Quick-Add & Controls Card */}
      <div className="bujo-card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-1.5">
              <Bell className="w-5 h-5 text-[var(--accent-primary)]" />
              Reminders &amp; Alarms
            </h2>
            {nearestUpcoming && (
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[11px] font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Next: {nearestUpcoming.title} ({formatCountdown(getReminderDueUtcMs(nearestUpcoming), nowMs)})
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, muted: !prev.settings.muted },
                  updatedAt: new Date().toISOString(),
                }))
              }
              title={store.settings.muted ? 'Unmute alarm sounds' : 'Mute alarm sounds'}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              {store.settings.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-500" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[var(--title-green)]" />
              )}
              <span className="hidden sm:inline">{store.settings.muted ? 'Muted' : 'Sound On'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    privacyBlurSensitive: !prev.settings.privacyBlurSensitive,
                  },
                  updatedAt: new Date().toISOString(),
                }))
              }
              title="Toggle privacy blur for amounts & policy numbers"
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              {store.settings.privacyBlurSensitive ? (
                <EyeOff className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Privacy</span>
            </button>

            <button
              type="button"
              onClick={() => setPacksOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <PackagePlus className="w-3.5 h-3.5 text-[#F4A261]" />
              <span>Starter Packs</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Sounds &amp; Rules</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingReminder(null)
                setPrefillDate(undefined)
                setModalOpen(true)
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--title-green)] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" /> New Reminder
            </button>
          </div>
        </div>

        {/* Natural-Language Quick Add Bar + Voice Input */}
        <form onSubmit={handleQuickAdd} className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[240px] relative flex items-center">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder='Quick add: "Pay electricity bill 1500 on 5th every month 9am #bills !high"'
              aria-label="Quick add reminder"
              className="w-full pl-9 pr-10 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs sm:text-sm"
            />
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label="Voice input reminder"
              title="Speak reminder"
              className={`absolute right-2 p-1.5 rounded-lg cursor-pointer ${
                voiceListening ? 'text-rose-500 animate-pulse' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--border-card)] text-xs font-extrabold cursor-pointer"
          >
            Quick Add
          </button>
        </form>

        {platform === 'web' && (
          <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
            <span>ℹ️ Sound plays only while the app is open or installed and running.</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="font-bold text-[var(--title-green)] hover:underline cursor-pointer"
            >
              Test alarm in 10s
            </button>
          </div>
        )}

        {/* Starter Packs Drawer */}
        {packsOpen && (
          <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {STARTER_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => {
                  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
                  const generated = pack.items(todayKey, tz, store.settings.currency)
                  onChangeStore((prev) => ({
                    ...prev,
                    reminders: [...generated, ...prev.reminders],
                    updatedAt: new Date().toISOString(),
                  }))
                  setPacksOpen(false)
                  onNotify(`Added "${pack.name}" (${generated.length} reminders) ✨`)
                }}
                className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-left hover:border-[var(--accent-primary)] cursor-pointer smooth-transition"
              >
                <div className="text-sm font-extrabold">{pack.emoji} {pack.name}</div>
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{pack.description}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 7-View Switcher + Search/Filter Bar */}
      <div className="bujo-card p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'today', label: 'Today', Icon: Bell },
                { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
                { id: 'timeline', label: 'Timeline', Icon: ListChecks },
                { id: 'categories', label: 'By Category', Icon: FolderKanban },
                { id: 'bills', label: 'Bills & Money', Icon: CreditCard },
                { id: 'vault', label: 'Vault', Icon: ShieldCheck },
                { id: 'history', label: 'History & Stats', Icon: History },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer smooth-transition ${
                  view === id
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] shadow-xs'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:opacity-85'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {store.filterPresets.map((fp) => (
              <button
                key={fp.id}
                type="button"
                onClick={() => {
                  setFilterCat(fp.categoryId ?? 'all')
                  setFilterPrio(fp.priority ?? 'all')
                  setFilterStatus(fp.status ?? 'all')
                }}
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[10px] font-bold cursor-pointer"
              >
                <Filter className="w-2.5 h-2.5 inline mr-1" />
                {fp.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setBulkMode((v) => !v)
                setSelectedIds([])
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                bulkMode
                  ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
              }`}
            >
              Bulk
            </button>
          </div>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, tag, category..."
              aria-label="Filter reminders"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </div>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            aria-label="Filter by category"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          >
            <option value="all">All Categories</option>
            {store.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>
            ))}
          </select>
          <select
            value={filterPrio}
            onChange={(e) => setFilterPrio(e.target.value as ReminderPriority | 'all')}
            aria-label="Filter by priority"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as typeof filterStatus)
            }
            aria-label="Filter by status"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="overdue">Overdue</option>
            <option value="completed">Completed</option>
            <option value="skipped">Skipped</option>
          </select>
          <input
            type="text"
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            placeholder="#tag"
            aria-label="Filter by tag"
            className="w-24 px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'priority' | 'amount')}
            aria-label="Sort reminders"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          >
            <option value="date">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="amount">Sort: Amount</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const name = `Preset ${store.filterPresets.length + 1}`
              const preset: ReminderFilterPreset = {
                id: createRemId('rfp'),
                name,
                categoryId: filterCat,
                priority: filterPrio,
                status: filterStatus,
                tag: filterTag,
              }
              onChangeStore((prev) => ({
                ...prev,
                filterPresets: [...prev.filterPresets, preset],
                updatedAt: new Date().toISOString(),
              }))
              onNotify(`Saved filter preset "${name}"`)
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold cursor-pointer"
          >
            Save Filter
          </button>
        </div>

        {bulkMode && selectedIds.length > 0 && (
          <div className="p-2 rounded-xl bg-[var(--header-strip)]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">{selectedIds.length} selected</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nowIso = new Date().toISOString()
                  onChangeStore((prev) => ({
                    ...prev,
                    reminders: prev.reminders.map((r) =>
                      selectedIds.includes(r.id)
                        ? { ...r, status: 'completed', completedAt: nowIso, updatedAt: nowIso }
                        : r,
                    ),
                    updatedAt: nowIso,
                  }))
                  setSelectedIds([])
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" /> Complete Selected
              </button>
              <button
                type="button"
                onClick={() => {
                  const nowIso = new Date().toISOString()
                  onChangeStore((prev) => ({
                    ...prev,
                    reminders: prev.reminders.map((r) =>
                      selectedIds.includes(r.id)
                        ? { ...r, deletedAt: nowIso, updatedAt: nowIso }
                        : r,
                    ),
                    updatedAt: nowIso,
                  }))
                  setSelectedIds([])
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Selected
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: TODAY / DASHBOARD */}
      {view === 'today' && (
        <div className="space-y-3">
          {overdueList.length > 0 && (
            <div className="bujo-card border-rose-500/60">
              <div className="bujo-header-strip bg-rose-500/15 text-rose-600 dark:text-rose-300">
                <span>⚠️ Overdue ({overdueList.length})</span>
                <button
                  type="button"
                  onClick={handleRescheduleAllOverdue}
                  className="px-2.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold tracking-normal normal-case cursor-pointer"
                >
                  Reschedule all overdue to Today
                </button>
              </div>
              <div className="p-3 space-y-2">
                {overdueList.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    category={catMap.get(r.categoryId)}
                    currency={store.settings.currency}
                    privacyBlur={store.settings.privacyBlurSensitive}
                    bulkMode={bulkMode}
                    selected={selectedIds.includes(r.id)}
                    onToggleSelect={(id) =>
                      setSelectedIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                      )
                    }
                    onDone={handleDoneClick}
                    onSnooze={handleSnooze}
                    onSkip={handleSkip}
                    onEdit={(item) => {
                      setEditingReminder(item)
                      setModalOpen(true)
                    }}
                    onDelete={handleDelete}
                    onTogglePin={(id) =>
                      onChangeStore((prev) => ({
                        ...prev,
                        reminders: prev.reminders.map((x) =>
                          x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                        ),
                      }))
                    }
                    onStartFocus={onStartFocusReminder}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="bujo-card">
            <div className="bujo-header-strip">
              <span>Due Today ({todayList.length})</span>
              <span className="tracking-normal normal-case text-[11px] font-bold">
                {todayKey}
              </span>
            </div>
            <div className="p-3 space-y-2">
              {todayList.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Nothing else due today — clear skies ahead! ☀️
                </div>
              ) : (
                todayList.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    category={catMap.get(r.categoryId)}
                    currency={store.settings.currency}
                    privacyBlur={store.settings.privacyBlurSensitive}
                    bulkMode={bulkMode}
                    selected={selectedIds.includes(r.id)}
                    onToggleSelect={(id) =>
                      setSelectedIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                      )
                    }
                    onDone={handleDoneClick}
                    onSnooze={handleSnooze}
                    onSkip={handleSkip}
                    onEdit={(item) => {
                      setEditingReminder(item)
                      setModalOpen(true)
                    }}
                    onDelete={handleDelete}
                    onTogglePin={(id) =>
                      onChangeStore((prev) => ({
                        ...prev,
                        reminders: prev.reminders.map((x) =>
                          x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                        ),
                      }))
                    }
                    onStartFocus={onStartFocusReminder}
                  />
                ))
              )}
            </div>
          </div>

          <div className="bujo-card">
            <div className="bujo-header-strip">
              <span>Next 7 Days ({next7List.length})</span>
            </div>
            <div className="p-3 space-y-2">
              {next7List.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No upcoming reminders in the next 7 days.
                </div>
              ) : (
                next7List.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    category={catMap.get(r.categoryId)}
                    currency={store.settings.currency}
                    privacyBlur={store.settings.privacyBlurSensitive}
                    bulkMode={bulkMode}
                    selected={selectedIds.includes(r.id)}
                    onToggleSelect={(id) =>
                      setSelectedIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                      )
                    }
                    onDone={handleDoneClick}
                    onSnooze={handleSnooze}
                    onSkip={handleSkip}
                    onEdit={(item) => {
                      setEditingReminder(item)
                      setModalOpen(true)
                    }}
                    onDelete={handleDelete}
                    onTogglePin={(id) =>
                      onChangeStore((prev) => ({
                        ...prev,
                        reminders: prev.reminders.map((x) =>
                          x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                        ),
                      }))
                    }
                    onStartFocus={onStartFocusReminder}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: CALENDAR */}
      {view === 'calendar' && (
        <RemindersCalendarView
          reminders={filteredReminders}
          categories={store.categories}
          weekStart={store.settings.weekStart}
          onRescheduleDate={(id, newDate) => {
            onChangeStore((prev) => ({
              ...prev,
              reminders: prev.reminders.map((r) =>
                r.id === id
                  ? { ...r, dueDate: newDate, updatedAt: new Date().toISOString() }
                  : r,
              ),
              updatedAt: new Date().toISOString(),
            }))
            onNotify(`Moved reminder to ${newDate} 📅`)
          }}
          onClickDayAdd={(dk) => {
            setEditingReminder(null)
            setPrefillDate(dk)
            setModalOpen(true)
          }}
          onSelectReminder={(r) => {
            setEditingReminder(r)
            setModalOpen(true)
          }}
        />
      )}

      {/* VIEW 3: TIMELINE / UPCOMING */}
      {view === 'timeline' && (
        <div className="space-y-3">
          {[
            { label: 'Today', items: filteredReminders.filter((r) => r.status === 'active' && r.dueDate <= todayKey) },
            { label: 'Tomorrow', items: filteredReminders.filter((r) => r.status === 'active' && r.dueDate === tomorrowKey) },
            { label: 'This Week', items: filteredReminders.filter((r) => r.status === 'active' && r.dueDate > tomorrowKey && r.dueDate <= weekEndKey) },
            { label: 'This Month', items: filteredReminders.filter((r) => r.status === 'active' && r.dueDate > weekEndKey && r.dueDate <= monthEndKey) },
            { label: 'Later', items: filteredReminders.filter((r) => r.status === 'active' && r.dueDate > monthEndKey) },
          ].map((bucket) => (
            <div key={bucket.label} className="bujo-card">
              <div className="bujo-header-strip">
                <span>{bucket.label} ({bucket.items.length})</span>
              </div>
              <div className="p-3 space-y-2">
                {bucket.items.length === 0 ? (
                  <div className="text-xs text-[var(--text-muted)]">No reminders in {bucket.label.toLowerCase()}.</div>
                ) : (
                  bucket.items.map((r) => (
                    <ReminderCard
                      key={r.id}
                      reminder={r}
                      category={catMap.get(r.categoryId)}
                      currency={store.settings.currency}
                      privacyBlur={store.settings.privacyBlurSensitive}
                      onDone={handleDoneClick}
                      onSnooze={handleSnooze}
                      onSkip={handleSkip}
                      onEdit={(item) => {
                        setEditingReminder(item)
                        setModalOpen(true)
                      }}
                      onDelete={handleDelete}
                      onTogglePin={(id) =>
                        onChangeStore((prev) => ({
                          ...prev,
                          reminders: prev.reminders.map((x) =>
                            x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                          ),
                        }))
                      }
                      onStartFocus={onStartFocusReminder}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VIEW 4: BY CATEGORY */}
      {view === 'categories' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {store.categories.map((cat) => {
            const catItems = filteredReminders.filter((r) => r.categoryId === cat.id && r.status === 'active')
            const totalAmt = catItems.reduce((s, r) => s + getReminderAmount(r), 0)
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setFilterCat(cat.id)
                  setView('today')
                }}
                className="bujo-card p-4 text-left hover:scale-[1.01] smooth-transition cursor-pointer space-y-2"
                style={{ borderTopWidth: '4px', borderTopColor: cat.color }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{cat.emoji}</span>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    {catItems.length} active
                  </span>
                </div>
                <div className="text-sm font-extrabold">{cat.name}</div>
                {totalAmt > 0 && (
                  <div className={`text-xs font-bold text-[var(--text-secondary)] ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                    Total: {store.settings.currency}{totalAmt.toLocaleString()}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* VIEW 5: BILLS & MONEY */}
      {view === 'bills' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bujo-card p-3">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Due This Week</div>
              <div className={`text-lg font-extrabold text-[#F4A261] ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                {store.settings.currency}{analytics.amountDueWeek.toLocaleString()}
              </div>
            </div>
            <div className="bujo-card p-3">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Due This Month</div>
              <div className={`text-lg font-extrabold text-[#E76F51] ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                {store.settings.currency}{analytics.amountDueMonth.toLocaleString()}
              </div>
            </div>
            <div className="bujo-card p-3">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Paid This Month</div>
              <div className={`text-lg font-extrabold text-[#52B788] ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                {store.settings.currency}{analytics.totalPaidThisMonth.toLocaleString()}
              </div>
            </div>
            <div className="bujo-card p-3">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Subscriptions / Yr</div>
              <div className={`text-lg font-extrabold text-[#F29BB5] ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                {store.settings.currency}{analytics.subscriptionsYearlyCost.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Subscriptions Overview */}
            <div className="bujo-card">
              <div className="bujo-header-strip">
                <span>🔄 Subscriptions Overview</span>
                <span className="tracking-normal normal-case text-[11px]">
                  {store.settings.currency}{analytics.subscriptionsMonthlyCost.toLocaleString()}/mo
                </span>
              </div>
              <div className="p-3 space-y-2">
                {liveReminders.filter((r) => r.categoryId === 'subscriptions' && r.status === 'active').map((sub) => (
                  <div key={sub.id} className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold">{sub.metadata.serviceName || sub.title}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {sub.metadata.billingCycle ?? 'monthly'} · Next: {sub.dueDate}
                        {sub.metadata.cancelBeforeDate && ` · ⚠️ Cancel before ${sub.metadata.cancelBeforeDate}`}
                      </div>
                    </div>
                    <div className={`text-right font-extrabold ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                      <div>{store.settings.currency}{getReminderAmount(sub).toLocaleString()}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {store.settings.currency}{computeSubscriptionAnnualCost(sub).toLocaleString()}/yr
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Category Spend Breakdown */}
            <div className="bujo-card">
              <div className="bujo-header-strip">
                <span>📊 Monthly Spend by Category</span>
              </div>
              <div className="p-3 space-y-2">
                {analytics.categoryBreakdown.filter((c) => c.amountTotal > 0).map((c) => (
                  <div key={c.categoryId} className="space-y-1 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{c.emoji} {c.name}</span>
                      <span className={store.settings.privacyBlurSensitive ? 'blur-xs' : ''}>
                        {store.settings.currency}{c.amountTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.round((c.amountTotal / Math.max(1, analytics.amountDueMonth + analytics.totalPaidThisMonth)) * 100))}%`,
                          backgroundColor: c.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bujo-card">
            <div className="bujo-header-strip">
              <span>All Bills, EMIs &amp; Financial Items ({financialItems.length})</span>
            </div>
            <div className="p-3 space-y-2">
              {financialItems.map((r) => (
                <ReminderCard
                  key={r.id}
                  reminder={r}
                  category={catMap.get(r.categoryId)}
                  currency={store.settings.currency}
                  privacyBlur={store.settings.privacyBlurSensitive}
                  onDone={handleDoneClick}
                  onSnooze={handleSnooze}
                  onSkip={handleSkip}
                  onEdit={(item) => {
                    setEditingReminder(item)
                    setModalOpen(true)
                  }}
                  onDelete={handleDelete}
                  onTogglePin={(id) =>
                    onChangeStore((prev) => ({
                      ...prev,
                      reminders: prev.reminders.map((x) =>
                        x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                      ),
                    }))
                  }
                  onStartFocus={onStartFocusReminder}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 6: INSURANCE & DOCUMENTS VAULT */}
      {view === 'vault' && (
        <div className="bujo-card">
          <div className="bujo-header-strip">
            <span className="flex items-center gap-1.5">
              <FileWarning className="w-3.5 h-3.5" />
              Insurance &amp; Documents Vault ({vaultItems.length})
            </span>
          </div>
          <div className="p-4">
            {vaultRequiresPin ? (
              <div className="py-10 max-w-xs mx-auto text-center space-y-3">
                <Lock className="w-8 h-8 mx-auto text-[var(--accent-primary)]" />
                <div className="text-sm font-extrabold">Vault Locked</div>
                <p className="text-xs text-[var(--text-muted)]">
                  Enter your Vault PIN to view policy numbers and documents.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={vaultPinInput}
                    onChange={(e) => setVaultPinInput(e.target.value)}
                    placeholder="Enter PIN"
                    className="flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (hashVaultPin(vaultPinInput.trim()) === store.settings.vaultPinHash) {
                        setVaultUnlocked(true)
                        setVaultPinInput('')
                      } else {
                        onNotify('Incorrect Vault PIN')
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[var(--title-green)] text-white text-xs font-bold cursor-pointer"
                  >
                    Unlock
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {vaultItems.map((item) => {
                  const daysLeft = Math.ceil(
                    (getReminderDueUtcMs(item) - nowMs) / 86_400_000,
                  )
                  const pct = Math.max(4, Math.min(100, Math.round((daysLeft / 90) * 100)))
                  const num = item.metadata.policyNumber || item.metadata.documentNumber || item.metadata.referenceNumber
                  return (
                    <div key={item.id} className="p-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold">
                            {catMap.get(item.categoryId)?.emoji} {item.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {item.metadata.provider || item.metadata.issuer || item.metadata.authority || 'Document'}
                            {num && (
                              <span className={`ml-2 font-mono ${store.settings.privacyBlurSensitive ? 'blur-xs' : ''}`}>
                                #{num}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            daysLeft < 0
                              ? 'bg-rose-500 text-white'
                              : daysLeft <= 15
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`}
                        </span>
                      </div>

                      <div className="h-2 rounded-full bg-[var(--bg-card)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: daysLeft <= 15 ? '#E63946' : daysLeft <= 45 ? '#F4A261' : '#52B788',
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span>Renewal / Expiry: <b>{item.dueDate}</b></span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReminder(item)
                            setModalOpen(true)
                          }}
                          className="font-bold text-[var(--title-green)] hover:underline cursor-pointer"
                        >
                          Inspect / Renew
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 7: HISTORY & FULL STATS */}
      {view === 'history' && (
        <div className="space-y-3">
          <RemindersStatsPanel
            store={store}
            analytics={analytics}
            onNotify={(m) => onNotify(m)}
          />

          <div className="bujo-card">
            <div className="bujo-header-strip">
              <span>Completed &amp; Skipped History</span>
            </div>
            <div className="p-3 space-y-2">
              {filteredReminders.filter((r) => r.status !== 'active').length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No completed or skipped reminders match your filter.
                </div>
              ) : (
                filteredReminders
                  .filter((r) => r.status !== 'active')
                  .map((r) => (
                    <ReminderCard
                      key={r.id}
                      reminder={r}
                      category={catMap.get(r.categoryId)}
                      currency={store.settings.currency}
                      privacyBlur={store.settings.privacyBlurSensitive}
                      onDone={handleDoneClick}
                      onSnooze={handleSnooze}
                      onSkip={handleSkip}
                      onEdit={(item) => {
                        setEditingReminder(item)
                        setModalOpen(true)
                      }}
                      onDelete={handleDelete}
                      onTogglePin={(id) =>
                        onChangeStore((prev) => ({
                          ...prev,
                          reminders: prev.reminders.map((x) =>
                            x.id === id ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() } : x,
                          ),
                        }))
                      }
                    />
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mark Paid / Payment History Modal */}
      {payPromptRem && (
        <div className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bujo-card w-full max-w-sm p-4 space-y-3 text-xs">
            <div className="text-sm font-extrabold">Mark Paid &amp; Log Payment</div>
            <div className="text-[var(--text-secondary)] font-semibold">{payPromptRem.title}</div>
            <div className="space-y-2">
              <input
                type="number"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder={`Amount paid (${store.settings.currency})`}
                className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <input
                type="text"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                placeholder="Method (UPI / Card / Bank)"
                className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Receipt / Transaction Ref (optional)"
                className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayPromptRem(null)}
                className="px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = payPromptRem
                  setPayPromptRem(null)
                  finalizeCompletion(
                    target,
                    Number(payAmount) > 0
                      ? { amount: Number(payAmount), method: payMethod, reference: payRef }
                      : undefined,
                  )
                }}
                className="px-3 py-1.5 rounded-xl bg-[var(--title-green)] text-white font-bold cursor-pointer"
              >
                Confirm Paid &amp; Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Reminder Modal */}
      {effectiveModalOpen && (
        <ReminderModal
          initialReminder={effectiveEditingReminder}
          prefillDate={prefillDate}
          categories={store.categories}
          settings={store.settings}
          customSounds={store.customSounds}
          existingReminders={store.reminders}
          tasks={tasks}
          goals={goals}
          habits={habits}
          notes={notes}
          onSave={(saved) => {
            onChangeStore((prev) => {
              const exists = prev.reminders.some((r) => r.id === saved.id)
              return {
                ...prev,
                reminders: exists
                  ? prev.reminders.map((r) => (r.id === saved.id ? saved : r))
                  : [saved, ...prev.reminders],
                updatedAt: new Date().toISOString(),
              }
            })
            closeReminderModal()
            onNotify(effectiveEditingReminder ? `Updated "${saved.title}"` : `Created "${saved.title}" 🔔`)
          }}
          onAddCategory={(cat) =>
            onChangeStore((prev) => ({
              ...prev,
              categories: [...prev.categories, cat],
              updatedAt: new Date().toISOString(),
            }))
          }
          onDelete={(id) => {
            handleDelete(id)
            closeReminderModal()
          }}
          onClose={closeReminderModal}
        />
      )}

      {/* Sounds & Rules & Platform Diagnostics Settings Modal */}
      {settingsOpen && (
        <RemindersSettingsModal
          settings={store.settings}
          customSounds={store.customSounds}
          onUpdateSettings={(patch) =>
            onChangeStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...patch },
              updatedAt: new Date().toISOString(),
            }))
          }
          onAddCustomSound={(snd) =>
            onChangeStore((prev) => ({
              ...prev,
              customSounds: [...prev.customSounds, snd],
              updatedAt: new Date().toISOString(),
            }))
          }
          onDeleteCustomSound={(sndId) =>
            onChangeStore((prev) => ({
              ...prev,
              customSounds: prev.customSounds.filter((s) => s.id !== sndId),
              updatedAt: new Date().toISOString(),
            }))
          }
          onTestAlarmIn10s={onTestAlarmIn10s}
          onTestEverythingNow={onTestEverythingNow}
          onExportIcs={() =>
            handleDownload(
              exportRemindersToIcs(store.reminders),
              `mugen-reminders-${todayKey}.ics`,
              'text/calendar;charset=utf-8;',
            )
          }
          onImportIcs={(icsText) => {
            const items = importRemindersFromIcs(icsText)
            const nowIso = new Date().toISOString()
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
            const created: ReminderItem[] = items.map((it) => ({
              id: createRemId('rem'),
              title: it.title,
              description: it.description,
              categoryId: 'custom',
              dueDate: it.dueDate,
              dueTime: it.dueTime,
              allDay: it.allDay,
              timeZone: tz,
              priority: 'medium',
              tags: ['imported'],
              attachments: [],
              url: it.url,
              recurrence: { kind: 'none', interval: 1 },
              alerts: makeAlertStages([60, 0]),
              metadata: { currency: store.settings.currency },
              checklist: [],
              notes: '',
              paymentHistory: [],
              status: 'active',
              createdAt: nowIso,
              updatedAt: nowIso,
            }))
            onChangeStore((prev) => ({
              ...prev,
              reminders: [...created, ...prev.reminders],
              updatedAt: nowIso,
            }))
            onNotify(`Imported ${created.length} reminders from ICS 📅`)
          }}
          onExportCsv={() =>
            handleDownload(
              remindersToCsv(store),
              `mugen-reminders-${todayKey}.csv`,
              'text/csv;charset=utf-8;',
            )
          }
          onExportJson={() =>
            handleDownload(
              JSON.stringify(store, null, 2),
              `mugen-reminders-${todayKey}.json`,
              'application/json',
            )
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
