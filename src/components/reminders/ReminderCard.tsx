import React, { useState } from 'react'
import {
  AlarmClock,
  Calendar,
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Pin,
  Repeat,
  SkipForward,
  Timer,
  Trash2,
} from 'lucide-react'
import type { ReminderCategory, ReminderItem } from '../../types/reminders'
import { buildGoogleCalendarUrl } from '../../utils/reminderRecurrence'
import { getReminderAmount, isReminderOverdue } from '../../utils/remindersStats'

interface ReminderCardProps {
  reminder: ReminderItem
  category: ReminderCategory | undefined
  currency: string
  privacyBlur: boolean
  selected?: boolean
  bulkMode?: boolean
  onToggleSelect?: (id: string) => void
  onDone: (reminder: ReminderItem) => void
  onSnooze: (reminder: ReminderItem, minutes: number) => void
  onSkip: (reminder: ReminderItem) => void
  onEdit: (reminder: ReminderItem) => void
  onDelete: (reminderId: string) => void
  onTogglePin: (reminderId: string) => void
  onStartFocus?: (reminder: ReminderItem) => void
  draggable?: boolean
}

const PRIORITY_STYLES: Record<
  ReminderItem['priority'],
  { label: string; badge: string }
> = {
  low: { label: 'Low', badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  medium: { label: 'Med', badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  high: { label: 'High', badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  critical: { label: 'Critical', badge: 'bg-rose-500/20 text-rose-600 dark:text-rose-300 animate-pulse' },
}

export const ReminderCard: React.FC<ReminderCardProps> = ({
  reminder,
  category,
  currency,
  privacyBlur,
  selected,
  bulkMode,
  onToggleSelect,
  onDone,
  onSnooze,
  onSkip,
  onEdit,
  onDelete,
  onTogglePin,
  onStartFocus,
  draggable,
}) => {
  const [revealed, setRevealed] = useState(false)
  const overdue = isReminderOverdue(reminder)
  const amt = getReminderAmount(reminder)
  const cur = reminder.metadata.currency ?? currency
  const prio = PRIORITY_STYLES[reminder.priority]
  const blurSensitive = privacyBlur && !revealed
  const isDone = reminder.status === 'completed'

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/reminder-id', reminder.id)
      }}
      className={`bujo-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 smooth-transition hover:shadow-md ${
        overdue ? 'border-rose-500/60 bg-rose-500/[0.04]' : ''
      } ${isDone ? 'opacity-70' : ''}`}
      style={
        reminder.colorLabel
          ? { borderLeftWidth: '4px', borderLeftColor: reminder.colorLabel }
          : undefined
      }
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {bulkMode && onToggleSelect && (
          <input
            type="checkbox"
            checked={Boolean(selected)}
            onChange={() => onToggleSelect(reminder.id)}
            aria-label={`Select ${reminder.title}`}
            className="mt-1 cursor-pointer"
          />
        )}

        <button
          type="button"
          onClick={() => onDone(reminder)}
          aria-label={isDone ? `Completed ${reminder.title}` : `Mark ${reminder.title} done`}
          className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 cursor-pointer smooth-transition active:scale-90 ${
            isDone
              ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
              : overdue
                ? 'border-rose-500 bg-[var(--bg-card)] hover:bg-rose-500/15'
                : 'border-[var(--accent-primary)] bg-[var(--bg-card)] hover:bg-[var(--header-strip)]'
          }`}
        >
          {isDone && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm" aria-hidden="true">{category?.emoji ?? '🔔'}</span>
            <button
              type="button"
              onClick={() => onEdit(reminder)}
              className={`text-xs sm:text-sm font-bold text-left hover:underline cursor-pointer ${
                isDone ? 'line-through' : ''
              }`}
            >
              {reminder.title}
            </button>
            {reminder.pinned && <Pin className="w-3 h-3 text-[var(--accent-primary)]" />}
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${prio.badge}`}>
              {prio.label}
            </span>
            {overdue && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-extrabold uppercase">
                Overdue
              </span>
            )}
            {reminder.recurrence.kind !== 'none' && (
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[9px] font-bold flex items-center gap-0.5">
                <Repeat className="w-2.5 h-2.5" /> {reminder.recurrence.kind.replace('_', ' ')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-secondary)]">
              📅 {reminder.dueDate} {reminder.allDay ? '· All day' : `· ${reminder.dueTime ?? ''}`}
            </span>
            {amt > 0 && (
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="font-extrabold text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                title={privacyBlur ? 'Tap to toggle amount visibility' : undefined}
              >
                <span className={blurSensitive ? 'blur-xs select-none' : ''}>
                  {cur}{amt.toLocaleString()}
                </span>
                {privacyBlur && (revealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />)}
              </button>
            )}
            {reminder.alerts.length > 0 && (
              <span>🔔 {reminder.alerts.filter((a) => a.enabled).length} alert(s)</span>
            )}
            {reminder.snoozedUntilIso && (
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                💤 Snoozed until {new Date(reminder.snoozedUntilIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {reminder.tags.map((tg) => (
              <span key={tg} className="px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[10px]">
                #{tg}
              </span>
            ))}
          </div>

          {reminder.description && (
            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1">
              {reminder.description}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-1 shrink-0">
        {!isDone && (
          <>
            <button
              type="button"
              onClick={() => onSnooze(reminder, 10)}
              title="Snooze 10 minutes"
              className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:bg-[var(--header-strip)] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <AlarmClock className="w-3 h-3" /> +10m
            </button>
            {reminder.recurrence.kind !== 'none' && (
              <button
                type="button"
                onClick={() => onSkip(reminder)}
                title="Skip this occurrence"
                className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer"
                aria-label="Skip occurrence"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
            {onStartFocus && (
              <button
                type="button"
                onClick={() => onStartFocus(reminder)}
                title="Work on this in Focus Timer"
                className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:text-[var(--title-green)] cursor-pointer"
                aria-label="Start Focus Timer for reminder"
              >
                <Timer className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}

        <a
          href={buildGoogleCalendarUrl(reminder)}
          target="_blank"
          rel="noopener noreferrer"
          title="Add to Google Calendar"
          className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80"
          aria-label="Add to Google Calendar"
        >
          <Calendar className="w-3.5 h-3.5" />
        </a>

        {(reminder.url || reminder.metadata.paymentUrl) && (
          <a
            href={reminder.metadata.paymentUrl || reminder.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open link"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80"
            aria-label="Open external URL"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        <button
          type="button"
          onClick={() => onTogglePin(reminder.id)}
          title="Pin / Unpin"
          className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer"
          aria-label="Toggle pin"
        >
          <Pin className={`w-3.5 h-3.5 ${reminder.pinned ? 'text-[var(--accent-primary)]' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => onEdit(reminder)}
          title="Edit"
          className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer"
          aria-label="Edit reminder"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(reminder.id)}
          title="Delete"
          className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:text-rose-500 cursor-pointer"
          aria-label="Delete reminder"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
