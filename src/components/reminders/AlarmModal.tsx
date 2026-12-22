import React from 'react'
import { AlarmClock, BellRing, Check, Clock, ExternalLink, SkipForward, X } from 'lucide-react'
import type { ReminderCategory, ReminderItem } from '../../types/reminders'
import type { ScheduledAlertEvent } from '../../utils/reminderScheduler'

interface AlarmModalProps {
  event: ScheduledAlertEvent
  reminder: ReminderItem
  category: ReminderCategory | undefined
  currency: string
  missedWhileAsleep?: boolean
  defaultSnoozeMinutes: number
  onDone: (reminder: ReminderItem) => void
  onSnooze: (reminder: ReminderItem, minutes: number) => void
  onSkip?: (reminder: ReminderItem) => void
  onOpen: (reminder: ReminderItem) => void
  onDismiss: () => void
}

export const AlarmModal: React.FC<AlarmModalProps> = ({
  event,
  reminder,
  category,
  currency,
  missedWhileAsleep,
  defaultSnoozeMinutes,
  onDone,
  onSnooze,
  onSkip,
  onOpen,
  onDismiss,
}) => {
  const amt = reminder.metadata.amount ?? reminder.metadata.premium
  const isCritical = reminder.priority === 'critical'
  const accentColor = isCritical ? '#E63946' : category?.color ?? '#F29BB5'

  return (
    <div
      className="no-print fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-live="assertive"
      aria-label={`Reminder alarm: ${reminder.title}`}
    >
      <div className="bujo-card w-full max-w-md overflow-hidden shadow-2xl border-2 animate-sprout-pop" style={{ borderColor: accentColor }}>
        <div
          className="px-4 py-2.5 flex items-center justify-between text-xs font-extrabold uppercase tracking-widest text-white"
          style={{ backgroundColor: accentColor }}
        >
          <span className="flex items-center gap-1.5">
            <BellRing className="w-4 h-4 animate-bounce" />
            {isCritical ? 'CRITICAL ALARM' : 'REMINDER ALARM'}
            {event.isEscalation && ` · ESCALATION #${event.escalationStep}`}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Silence and close alarm"
            className="p-1 rounded-lg bg-white/20 hover:bg-white/30 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 text-center space-y-4">
          {missedWhileAsleep && (
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
              ⚠️ Missed while device was asleep / closed — caught up now
            </div>
          )}

          {/* Pulsing Category Emblem */}
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            <span
              className="absolute inset-0 rounded-full opacity-35 animate-ping"
              style={{ backgroundColor: accentColor }}
            />
            <span
              className="relative w-16 h-16 rounded-full border-2 flex items-center justify-center text-3xl bg-[var(--bg-subtle)] shadow-md"
              style={{ borderColor: accentColor }}
            >
              {category?.emoji ?? '🔔'}
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {category?.name ?? 'Reminder'} · {event.stageLabel}
            </div>
            <h2 className="text-xl font-extrabold leading-snug text-[var(--text-primary)]">
              {reminder.title}
            </h2>
            {reminder.description && (
              <p className="text-xs text-[var(--text-secondary)]">
                {reminder.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] font-semibold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              {reminder.dueDate} {reminder.allDay ? '(All day)' : reminder.dueTime}
            </span>
            {typeof amt === 'number' && amt > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 font-extrabold">
                {reminder.metadata.currency ?? currency}
                {amt.toLocaleString()}
              </span>
            )}
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onDone(reminder)}
              className="py-3 px-4 rounded-xl bg-[var(--title-green)] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-md hover:opacity-90 cursor-pointer active:scale-95 smooth-transition"
            >
              <Check className="w-4 h-4" strokeWidth={3} />
              Done
            </button>
            <button
              type="button"
              onClick={() => onSnooze(reminder, defaultSnoozeMinutes)}
              className="py-3 px-4 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--border-card)] font-extrabold text-sm flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer active:scale-95 smooth-transition"
            >
              <AlarmClock className="w-4 h-4" />
              Snooze {defaultSnoozeMinutes}m
            </button>
          </div>

          {/* Quick Snooze Chips */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            {[
              { label: '5m', min: 5 },
              { label: '30m', min: 30 },
              { label: '1h', min: 60 },
              { label: 'Tomorrow', min: 1440 },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => onSnooze(reminder, s.min)}
                className="px-2.5 py-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:bg-[var(--header-strip)] font-semibold cursor-pointer"
              >
                +{s.label}
              </button>
            ))}
            {reminder.recurrence.kind !== 'none' && onSkip && (
              <button
                type="button"
                onClick={() => onSkip(reminder)}
                className="px-2.5 py-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3 h-3" /> Skip
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen(reminder)}
              className="px-2.5 py-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" /> Open
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
