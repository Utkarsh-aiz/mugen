import React, { useMemo, useState } from 'react'
import {
  Bell,
  Calendar,
  CheckSquare,
  Link2,
  Paperclip,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import type { DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import type {
  ReminderAlertStage,
  ReminderAttachment,
  ReminderCategory,
  ReminderChecklistItem,
  ReminderCustomSound,
  ReminderItem,
  ReminderMetadata,
  ReminderPriority,
  ReminderRecurrenceKind,
  ReminderRecurrenceRule,
  ReminderSettings,
} from '../../types/reminders'
import { getTodayParts } from '../../utils/calendar'
import {
  buildGoogleCalendarUrl,
  getLocalTimeZone,
} from '../../utils/reminderRecurrence'
import {
  ALERT_PRESETS,
  createRemId,
  formatOffsetLabel,
  makeAlertStages,
} from '../../utils/remindersStorage'
import { SOUND_LIBRARY } from '../../utils/soundDefinitions'

interface ReminderModalProps {
  initialReminder: ReminderItem | null
  prefillDate?: string
  categories: ReminderCategory[]
  settings: ReminderSettings
  customSounds: ReminderCustomSound[]
  existingReminders: ReminderItem[]
  tasks: TaskItem[]
  goals: GoalItem[]
  habits: DailyHabit[]
  notes: NotePage[]
  onSave: (reminder: ReminderItem) => void
  onAddCategory: (cat: ReminderCategory) => void
  onDelete?: (reminderId: string) => void
  onClose: () => void
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const ReminderModal: React.FC<ReminderModalProps> = ({
  initialReminder,
  prefillDate,
  categories,
  settings,
  customSounds,
  existingReminders,
  tasks,
  goals,
  habits,
  notes,
  onSave,
  onAddCategory,
  onDelete,
  onClose,
}) => {
  const todayKey = getTodayParts().dateKey
  const [title, setTitle] = useState(initialReminder?.title ?? '')
  const [description, setDescription] = useState(initialReminder?.description ?? '')
  const [categoryId, setCategoryId] = useState(initialReminder?.categoryId ?? 'bills')
  const [dueDate, setDueDate] = useState(initialReminder?.dueDate ?? prefillDate ?? todayKey)
  const [dueTime, setDueTime] = useState(initialReminder?.dueTime ?? '09:00')
  const [allDay, setAllDay] = useState(initialReminder?.allDay ?? false)
  const [timeZone, setTimeZone] = useState(initialReminder?.timeZone ?? getLocalTimeZone())
  const [priority, setPriority] = useState<ReminderPriority>(initialReminder?.priority ?? 'medium')
  const [tagsRaw, setTagsRaw] = useState((initialReminder?.tags ?? []).join(', '))
  const [url, setUrl] = useState(initialReminder?.url ?? '')
  const [pinned, setPinned] = useState(Boolean(initialReminder?.pinned))
  const [colorLabel, setColorLabel] = useState(initialReminder?.colorLabel ?? '')
  const [notesText, setNotesText] = useState(initialReminder?.notes ?? '')
  const [metadata, setMetadata] = useState<ReminderMetadata>(
    initialReminder?.metadata ?? { currency: settings.currency },
  )
  const [recurrence, setRecurrence] = useState<ReminderRecurrenceRule>(
    initialReminder?.recurrence ?? { kind: 'none', interval: 1 },
  )
  const [alerts, setAlerts] = useState<ReminderAlertStage[]>(
    initialReminder?.alerts ?? makeAlertStages([1440, 60, 0]),
  )
  const [customOffsetVal, setCustomOffsetVal] = useState(30)
  const [customOffsetUnit, setCustomOffsetUnit] = useState<'min' | 'hr' | 'day'>('min')
  const [soundId, setSoundId] = useState(initialReminder?.soundId ?? '')
  const [ringMode, setRingMode] = useState<'default' | 'once' | 'repeat' | 'until_dismissed'>(
    initialReminder?.ringMode ?? 'default',
  )
  const [checklist, setChecklist] = useState<ReminderChecklistItem[]>(
    initialReminder?.checklist ?? [],
  )
  const [newChecklistText, setNewChecklistText] = useState('')
  const [attachments, setAttachments] = useState<ReminderAttachment[]>(
    initialReminder?.attachments ?? [],
  )
  const [newAttachUrl, setNewAttachUrl] = useState('')
  const [linkedTaskId, setLinkedTaskId] = useState(initialReminder?.linkedTaskId ?? '')
  const [linkedGoalId, setLinkedGoalId] = useState(initialReminder?.linkedGoalId ?? '')
  const [linkedHabitId, setLinkedHabitId] = useState(initialReminder?.linkedHabitId ?? '')
  const [linkedNoteId, setLinkedNoteId] = useState(initialReminder?.linkedNoteId ?? '')
  const [newCatOpen, setNewCatOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatEmoji, setNewCatEmoji] = useState('📌')
  const [newCatColor, setNewCatColor] = useState('#9B8AE6')

  // Duplicate / conflict detector
  const duplicateWarning = useMemo(() => {
    const clean = title.trim().toLowerCase()
    if (!clean) return null
    const dup = existingReminders.find(
      (r) =>
        r.id !== initialReminder?.id &&
        !r.deletedAt &&
        r.status === 'active' &&
        (r.title.trim().toLowerCase() === clean ||
          (r.dueDate === dueDate && !allDay && r.dueTime === dueTime)),
    )
    if (!dup) return null
    return dup.title.trim().toLowerCase() === clean
      ? `Similar reminder already exists: "${dup.title}" (${dup.dueDate})`
      : `Time conflict on ${dueDate} ${dueTime} with "${dup.title}"`
  }, [title, dueDate, dueTime, allDay, existingReminders, initialReminder?.id])

  const patchMeta = (patch: Partial<ReminderMetadata>) =>
    setMetadata((prev) => ({ ...prev, ...patch }))

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId)
    if (!initialReminder) {
      const cat = categories.find((c) => c.id === nextId)
      if (cat?.defaultAlertOffsetsMin) {
        setAlerts(makeAlertStages(cat.defaultAlertOffsetsMin))
      }
    }
  }

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 1_200_000) {
      alert('Attachments must be under 1.2 MB to sync smoothly.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const kind = file.type.includes('pdf') ? 'pdf' : 'image'
        setAttachments((prev) => [
          ...prev,
          {
            id: createRemId('att'),
            name: file.name,
            kind,
            url: reader.result as string,
            sizeBytes: file.size,
          },
        ])
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const nowIso = new Date().toISOString()
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean)

    const built: ReminderItem = {
      id: initialReminder?.id ?? createRemId('rem'),
      title: title.trim(),
      description: description.trim(),
      categoryId,
      dueDate,
      dueTime: allDay ? null : dueTime,
      allDay,
      timeZone: timeZone || getLocalTimeZone(),
      priority,
      tags,
      attachments,
      url: url.trim() || undefined,
      colorLabel: colorLabel || undefined,
      pinned,
      linkedTaskId: linkedTaskId || null,
      linkedGoalId: linkedGoalId || null,
      linkedHabitId: linkedHabitId || null,
      linkedNoteId: linkedNoteId || null,
      recurrence,
      alerts,
      soundId: soundId || null,
      ringMode,
      snoozedUntilIso: initialReminder?.snoozedUntilIso ?? null,
      escalationCount: initialReminder?.escalationCount ?? 0,
      lastEscalatedAtIso: initialReminder?.lastEscalatedAtIso ?? null,
      metadata: {
        ...metadata,
        currency: metadata.currency || settings.currency,
      },
      checklist,
      notes: notesText,
      paymentHistory: initialReminder?.paymentHistory ?? [],
      status: initialReminder?.status ?? 'active',
      completedAt: initialReminder?.completedAt ?? null,
      completedOnTime: initialReminder?.completedOnTime ?? null,
      archived: initialReminder?.archived ?? false,
      deletedAt: null,
      createdAt: initialReminder?.createdAt ?? nowIso,
      updatedAt: nowIso,
    }
    onSave(built)
  }

  const isFinancialCategory = ['bills', 'insurance', 'subscriptions', 'emi', 'utilities', 'taxes'].includes(categoryId)

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={initialReminder ? 'Edit reminder' : 'New reminder'}
    >
      <div className="bujo-card w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            {initialReminder ? 'Edit Reminder' : 'Create Reminder'}
          </span>
          <div className="flex items-center gap-2">
            {initialReminder && (
              <a
                href={buildGoogleCalendarUrl(initialReminder)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold tracking-normal normal-case flex items-center gap-1"
              >
                <Calendar className="w-3 h-3" /> Add to Google Calendar
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reminder modal"
              className="p-0.5 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto thin-scroll text-xs">
          {duplicateWarning && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-semibold">
              ⚠️ {duplicateWarning}
            </div>
          )}

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-8">
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Title *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pay electricity bill, Passport renewal..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm font-semibold"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReminderPriority)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] font-bold"
              >
                <option value="low">🟢 Low</option>
                <option value="medium">🟡 Medium</option>
                <option value="high">🟠 High</option>
                <option value="critical">🔴 Critical (Alarm)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary or context..."
              className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </div>

          {/* Category + Custom Category Builder */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Category
              </label>
              <button
                type="button"
                onClick={() => setNewCatOpen((v) => !v)}
                className="text-[11px] font-bold text-[var(--title-green)] hover:underline cursor-pointer"
              >
                + Custom Category
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1 cursor-pointer smooth-transition ${
                    categoryId === cat.id
                      ? 'text-white shadow-xs'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-card)]'
                  }`}
                  style={
                    categoryId === cat.id
                      ? { backgroundColor: cat.color, borderColor: cat.color }
                      : undefined
                  }
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>

            {newCatOpen && (
              <div className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newCatEmoji}
                  onChange={(e) => setNewCatEmoji(e.target.value)}
                  className="w-12 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-center"
                  placeholder="📌"
                />
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  placeholder="Category name"
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-8 h-7 rounded cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCatName.trim()) return
                    const created: ReminderCategory = {
                      id: createRemId('rcat'),
                      name: newCatName.trim(),
                      emoji: newCatEmoji.trim() || '📌',
                      color: newCatColor,
                      builtIn: false,
                      defaultAlertOffsetsMin: [60, 0],
                    }
                    onAddCategory(created)
                    setCategoryId(created.id)
                    setNewCatName('')
                    setNewCatOpen(false)
                  }}
                  className="px-3 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          {/* Date, Time, All-Day, Timezone, Pin */}
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Due Date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Time
              </label>
              <input
                type="time"
                disabled={allDay}
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] disabled:opacity-45"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Timezone
              </label>
              <input
                type="text"
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px]"
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between gap-2 pb-1">
              <label className="flex items-center gap-1 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                />
                All day
              </label>
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                title="Pin reminder"
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  pinned
                    ? 'bg-[var(--header-strip)] border-[var(--accent-primary)] text-[var(--header-strip-text)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)] text-[var(--text-muted)]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Category-Tailored Extra Fields */}
          <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Category Details
            </div>

            {isFinancialCategory && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={metadata.amount ?? ''}
                    onChange={(e) =>
                      patchMeta({ amount: e.target.value ? Number(e.target.value) : null })
                    }
                    placeholder="1500"
                    className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Currency</label>
                  <input
                    type="text"
                    value={metadata.currency ?? settings.currency}
                    onChange={(e) => patchMeta({ currency: e.target.value })}
                    className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Payee / Provider</label>
                  <input
                    type="text"
                    value={metadata.payee ?? metadata.provider ?? ''}
                    onChange={(e) => patchMeta({ payee: e.target.value, provider: e.target.value })}
                    className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Account / Ref #</label>
                  <input
                    type="text"
                    value={metadata.accountNumber ?? metadata.referenceNumber ?? ''}
                    onChange={(e) =>
                      patchMeta({ accountNumber: e.target.value, referenceNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
              </div>
            )}

            {categoryId === 'bills' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={metadata.paymentMethod ?? ''}
                  onChange={(e) => patchMeta({ paymentMethod: e.target.value })}
                  placeholder="Payment method (UPI / Card / Netbanking)"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="url"
                  value={metadata.paymentUrl ?? ''}
                  onChange={(e) => patchMeta({ paymentUrl: e.target.value })}
                  placeholder="Payment URL (https://...)"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <label className="flex items-center gap-1.5 font-semibold px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(metadata.autoPay)}
                    onChange={(e) => patchMeta({ autoPay: e.target.checked })}
                  />
                  Auto-pay enabled
                </label>
              </div>
            )}

            {categoryId === 'insurance' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={metadata.insuranceType ?? 'health'}
                  onChange={(e) =>
                    patchMeta({ insuranceType: e.target.value as ReminderMetadata['insuranceType'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="health">Health</option>
                  <option value="life">Life</option>
                  <option value="vehicle">Vehicle</option>
                  <option value="home">Home</option>
                  <option value="travel">Travel</option>
                </select>
                <input
                  type="text"
                  value={metadata.policyNumber ?? ''}
                  onChange={(e) => patchMeta({ policyNumber: e.target.value })}
                  placeholder="Policy Number"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="number"
                  value={metadata.coverageAmount ?? ''}
                  onChange={(e) =>
                    patchMeta({ coverageAmount: e.target.value ? Number(e.target.value) : null })
                  }
                  placeholder="Coverage Amount"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="date"
                  value={metadata.renewalDate ?? ''}
                  onChange={(e) => patchMeta({ renewalDate: e.target.value })}
                  title="Renewal date"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'subscriptions' && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={metadata.serviceName ?? ''}
                  onChange={(e) => patchMeta({ serviceName: e.target.value })}
                  placeholder="Service name"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <select
                  value={metadata.billingCycle ?? 'monthly'}
                  onChange={(e) =>
                    patchMeta({ billingCycle: e.target.value as ReminderMetadata['billingCycle'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
                <input
                  type="date"
                  value={metadata.freeTrialEndDate ?? ''}
                  onChange={(e) => patchMeta({ freeTrialEndDate: e.target.value })}
                  title="Free trial end date"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="date"
                  value={metadata.cancelBeforeDate ?? ''}
                  onChange={(e) => patchMeta({ cancelBeforeDate: e.target.value })}
                  title="Cancel before date"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'emi' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="number"
                  value={metadata.minimumDue ?? ''}
                  onChange={(e) =>
                    patchMeta({ minimumDue: e.target.value ? Number(e.target.value) : null })
                  }
                  placeholder="Minimum Due"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="date"
                  value={metadata.statementDate ?? ''}
                  onChange={(e) => patchMeta({ statementDate: e.target.value })}
                  title="Statement date"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.lender ?? ''}
                  onChange={(e) => patchMeta({ lender: e.target.value })}
                  placeholder="Bank / Lender"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'taxes' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={metadata.taxKind ?? 'ITR'}
                  onChange={(e) =>
                    patchMeta({ taxKind: e.target.value as ReminderMetadata['taxKind'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  {['ITR', 'GST', 'License', 'Passport', 'ID', 'Vehicle PUC', 'Registration', 'Other'].map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={metadata.authority ?? ''}
                  onChange={(e) => patchMeta({ authority: e.target.value })}
                  placeholder="Authority / Portal"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'utilities' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={metadata.utilityType ?? 'electricity'}
                  onChange={(e) =>
                    patchMeta({ utilityType: e.target.value as ReminderMetadata['utilityType'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  {['rent', 'electricity', 'water', 'internet', 'phone', 'gas', 'other'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={metadata.consumerNumber ?? ''}
                  onChange={(e) => patchMeta({ consumerNumber: e.target.value })}
                  placeholder="Consumer / Meter ID"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'health' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={metadata.healthKind ?? 'medicine'}
                  onChange={(e) =>
                    patchMeta({ healthKind: e.target.value as ReminderMetadata['healthKind'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="medicine">Medicine</option>
                  <option value="doctor">Doctor Appointment</option>
                  <option value="checkup">Checkup</option>
                  <option value="vaccination">Vaccination</option>
                  <option value="refill">Refill</option>
                </select>
                <input
                  type="text"
                  value={metadata.dosage ?? ''}
                  onChange={(e) => patchMeta({ dosage: e.target.value })}
                  placeholder="Dosage (e.g. 500mg after meal)"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.doctorOrClinic ?? ''}
                  onChange={(e) => patchMeta({ doctorOrClinic: e.target.value })}
                  placeholder="Doctor / Clinic"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'birthdays' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={metadata.personName ?? ''}
                  onChange={(e) => patchMeta({ personName: e.target.value })}
                  placeholder="Person / Couple name"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.giftIdea ?? ''}
                  onChange={(e) => patchMeta({ giftIdea: e.target.value })}
                  placeholder="Gift idea note..."
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'travel' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={metadata.travelType ?? 'flight'}
                  onChange={(e) =>
                    patchMeta({ travelType: e.target.value as ReminderMetadata['travelType'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="flight">Flight</option>
                  <option value="train">Train</option>
                  <option value="bus">Bus</option>
                  <option value="hotel">Hotel</option>
                </select>
                <input
                  type="text"
                  value={metadata.bookingRef ?? ''}
                  onChange={(e) => patchMeta({ bookingRef: e.target.value })}
                  placeholder="PNR / Booking Ref"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.origin ?? ''}
                  onChange={(e) => patchMeta({ origin: e.target.value })}
                  placeholder="From"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.destination ?? ''}
                  onChange={(e) => patchMeta({ destination: e.target.value })}
                  placeholder="To"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {categoryId === 'documents' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={metadata.docType ?? 'passport'}
                  onChange={(e) =>
                    patchMeta({ docType: e.target.value as ReminderMetadata['docType'] })
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="passport">Passport</option>
                  <option value="visa">Visa</option>
                  <option value="warranty">Warranty</option>
                  <option value="domain">Domain</option>
                  <option value="hosting">Hosting</option>
                  <option value="contract">Contract</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="text"
                  value={metadata.documentNumber ?? ''}
                  onChange={(e) => patchMeta({ documentNumber: e.target.value })}
                  placeholder="Document / Domain ID"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.issuer ?? ''}
                  onChange={(e) => patchMeta({ issuer: e.target.value })}
                  placeholder="Issuer / Registrar"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="date"
                  value={metadata.expiryDate ?? ''}
                  onChange={(e) => patchMeta({ expiryDate: e.target.value })}
                  title="Expiry date"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}

            {['deadlines', 'appointments', 'events', 'exams', 'custom'].includes(categoryId) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={metadata.project ?? metadata.subjectOrHost ?? ''}
                  onChange={(e) =>
                    patchMeta({ project: e.target.value, subjectOrHost: e.target.value })
                  }
                  placeholder={categoryId === 'deadlines' ? 'Project name' : 'Subject / Host / Organizer'}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
                <input
                  type="text"
                  value={metadata.locationOrLink ?? ''}
                  onChange={(e) => patchMeta({ locationOrLink: e.target.value })}
                  placeholder="Location or Meeting link"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
            )}
          </div>

          {/* Recurrence */}
          <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Recurrence
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={recurrence.kind}
                onChange={(e) =>
                  setRecurrence((prev) => ({
                    ...prev,
                    kind: e.target.value as ReminderRecurrenceKind,
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-semibold"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half_yearly">Half-yearly</option>
                <option value="yearly">Yearly</option>
                <option value="every_n">Every N...</option>
                <option value="custom">Custom</option>
              </select>

              {recurrence.kind !== 'none' && (
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={recurrence.interval}
                  onChange={(e) =>
                    setRecurrence((prev) => ({
                      ...prev,
                      interval: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  title="Interval"
                />
              )}

              {(recurrence.kind === 'every_n' || recurrence.kind === 'custom') && (
                <select
                  value={recurrence.unit ?? 'days'}
                  onChange={(e) =>
                    setRecurrence((prev) => ({
                      ...prev,
                      unit: e.target.value as ReminderRecurrenceRule['unit'],
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
              )}

              {['monthly', 'quarterly', 'half_yearly', 'yearly'].includes(recurrence.kind) && (
                <select
                  value={recurrence.monthlyMode ?? 'day_of_month'}
                  onChange={(e) =>
                    setRecurrence((prev) => ({
                      ...prev,
                      monthlyMode: e.target.value as 'day_of_month' | 'last_day',
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="day_of_month">Same day (clamps month-end)</option>
                  <option value="last_day">Last day of month</option>
                </select>
              )}

              {recurrence.kind !== 'none' && (
                <input
                  type="date"
                  value={recurrence.endDate ?? ''}
                  onChange={(e) =>
                    setRecurrence((prev) => ({ ...prev, endDate: e.target.value || null }))
                  }
                  title="Optional end date"
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              )}
            </div>

            {recurrence.kind === 'weekly' && (
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS.map((wd, idx) => {
                  const active = (recurrence.weekdays ?? []).includes(idx)
                  return (
                    <button
                      key={wd}
                      type="button"
                      onClick={() =>
                        setRecurrence((prev) => {
                          const cur = prev.weekdays ?? []
                          const next = active ? cur.filter((x) => x !== idx) : [...cur, idx]
                          return { ...prev, weekdays: next }
                        })
                      }
                      className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                          : 'bg-[var(--bg-card)] border-[var(--border-card)]'
                      }`}
                    >
                      {wd}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Multi-stage Alerts & Sound */}
          <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Multi-Stage Alerts
              </span>
              <select
                value=""
                onChange={(e) => {
                  const preset = ALERT_PRESETS.find((p) => p.id === e.target.value)
                  if (preset) setAlerts(makeAlertStages(preset.offsetsMin))
                }}
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px]"
              >
                <option value="">Apply alert preset...</option>
                {ALERT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {alerts.map((al) => (
                <span
                  key={al.id}
                  className="px-2.5 py-1 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] font-bold text-[11px] flex items-center gap-1.5"
                >
                  <span>{al.label || formatOffsetLabel(al.offsetMinutes)}</span>
                  <button
                    type="button"
                    onClick={() => setAlerts((prev) => prev.filter((x) => x.id !== al.id))}
                    className="hover:opacity-70 cursor-pointer"
                    aria-label="Remove alert stage"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="number"
                min={0}
                value={customOffsetVal}
                onChange={(e) => setCustomOffsetVal(Math.max(0, Number(e.target.value) || 0))}
                className="w-16 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <select
                value={customOffsetUnit}
                onChange={(e) => setCustomOffsetUnit(e.target.value as 'min' | 'hr' | 'day')}
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="min">minutes before</option>
                <option value="hr">hours before</option>
                <option value="day">days before</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const mult = customOffsetUnit === 'day' ? 1440 : customOffsetUnit === 'hr' ? 60 : 1
                  const mins = customOffsetVal * mult
                  setAlerts((prev) => [
                    ...prev,
                    {
                      id: createRemId('al'),
                      offsetMinutes: mins,
                      label: formatOffsetLabel(mins),
                      enabled: true,
                    },
                  ])
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] font-bold cursor-pointer"
              >
                + Add Stage
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Sound Override</label>
                <select
                  value={soundId}
                  onChange={(e) => setSoundId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="">Use priority / category default</option>
                  {SOUND_LIBRARY.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.pitch})
                    </option>
                  ))}
                  {customSounds.map((cs) => (
                    <option key={cs.id} value={cs.id}>
                      Custom: {cs.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">Ring Mode</label>
                <select
                  value={ringMode}
                  onChange={(e) =>
                    setRingMode(e.target.value as 'default' | 'once' | 'repeat' | 'until_dismissed')
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="default">Default (from Priority)</option>
                  <option value="once">Play once</option>
                  <option value="repeat">Repeat N times</option>
                  <option value="until_dismissed">Ring until dismissed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)]">
              Checklist (Renewal steps / Docs needed)
            </label>
            <div className="space-y-1">
              {checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() =>
                      setChecklist((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)),
                      )
                    }
                  />
                  <span className={`flex-1 ${item.done ? 'line-through opacity-60' : ''}`}>
                    {item.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((c) => c.id !== item.id))}
                    className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newChecklistText.trim()) {
                    e.preventDefault()
                    setChecklist((prev) => [
                      ...prev,
                      { id: createRemId('chk'), text: newChecklistText.trim(), done: false },
                    ])
                    setNewChecklistText('')
                  }
                }}
                placeholder="Add checklist step..."
                className="flex-1 px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newChecklistText.trim()) return
                  setChecklist((prev) => [
                    ...prev,
                    { id: createRemId('chk'), text: newChecklistText.trim(), done: false },
                  ])
                  setNewChecklistText('')
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-card)] font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Links, Tags, Color, URL & Attachments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="bills, home, urgent"
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                URL (Payment / Portal link)
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </div>
          </div>

          {/* Links to Task / Goal / Habit / Note */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={linkedTaskId}
              onChange={(e) => setLinkedTaskId(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              aria-label="Link to task"
            >
              <option value="">Link Task...</option>
              {tasks.filter((t) => !t.deletedAt).map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
            <select
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              aria-label="Link to goal"
            >
              <option value="">Link Goal...</option>
              {goals.filter((g) => !g.deletedAt).map((g) => (
                <option key={g.id} value={g.id}>{g.emoji} {g.title}</option>
              ))}
            </select>
            <select
              value={linkedHabitId}
              onChange={(e) => setLinkedHabitId(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              aria-label="Link to habit"
            >
              <option value="">Link Habit...</option>
              {habits.filter((h) => h.name.trim()).map((h) => (
                <option key={h.id} value={h.id}>{h.emoji} {h.name}</option>
              ))}
            </select>
            <select
              value={linkedNoteId}
              onChange={(e) => setLinkedNoteId(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              aria-label="Link to note"
            >
              <option value="">Link Note...</option>
              {notes.filter((n) => !n.deletedAt).map((n) => (
                <option key={n.id} value={n.id}>{n.emoji} {n.title}</option>
              ))}
            </select>
          </div>

          {/* Attachments & Color Label */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Color label:</span>
                {['', '#F29BB5', '#F4A261', '#F2C94C', '#6FA8DC', '#9B8AE6', '#52B788'].map((c) => (
                  <button
                    key={c || 'none'}
                    type="button"
                    onClick={() => setColorLabel(c)}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      colorLabel === c ? 'ring-2 ring-offset-1 ring-[var(--text-primary)]' : ''
                    }`}
                    style={{ backgroundColor: c || 'transparent' }}
                    aria-label={c || 'No color label'}
                  />
                ))}
              </div>

              <label className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center gap-1 cursor-pointer">
                <Paperclip className="w-3 h-3" /> Attach Image/PDF
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileAttach}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-1.5">
              <input
                type="url"
                value={newAttachUrl}
                onChange={(e) => setNewAttachUrl(e.target.value)}
                placeholder="Or paste an attachment link..."
                className="flex-1 px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAttachUrl.trim()) return
                  setAttachments((prev) => [
                    ...prev,
                    { id: createRemId('att'), name: 'Link', kind: 'link', url: newAttachUrl.trim() },
                  ])
                  setNewAttachUrl('')
                }}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="px-2 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-card)] flex items-center gap-1.5 text-[11px]"
                  >
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Extra details, login hints, documents needed..."
              className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-card)]">
            {initialReminder && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(initialReminder.id)}
                className="px-3 py-2 rounded-xl border border-red-400/50 text-red-500 font-bold flex items-center gap-1 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--title-green)] text-white font-extrabold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                {initialReminder ? 'Save Changes' : 'Create Reminder'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
