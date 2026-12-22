import React, { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { ReminderCategory, ReminderItem } from '../../types/reminders'
import {
  getDaysInMonth,
  getMonthName,
  getTodayParts,
  parseMonthKey,
} from '../../utils/calendar'
import { addDaysCalendar, formatDateKeyParts } from '../../utils/reminderRecurrence'

interface RemindersCalendarViewProps {
  reminders: ReminderItem[]
  categories: ReminderCategory[]
  weekStart: 'mon' | 'sun'
  onRescheduleDate: (reminderId: string, newDateKey: string) => void
  onClickDayAdd: (dateKey: string) => void
  onSelectReminder: (reminder: ReminderItem) => void
}

export const RemindersCalendarView: React.FC<RemindersCalendarViewProps> = ({
  reminders,
  categories,
  weekStart,
  onRescheduleDate,
  onClickDayAdd,
  onSelectReminder,
}) => {
  const todayParts = getTodayParts()
  const [mode, setMode] = useState<'month' | 'week' | 'agenda'>('month')
  const [monthKey, setMonthKey] = useState(todayParts.monthKey)
  const [weekAnchorKey, setWeekAnchorKey] = useState(todayParts.dateKey)

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )

  const byDate = useMemo(() => {
    const map = new Map<string, ReminderItem[]>()
    for (const r of reminders) {
      if (r.deletedAt || r.archived) continue
      const list = map.get(r.dueDate) ?? []
      list.push(r)
      map.set(r.dueDate, list)
    }
    return map
  }, [reminders])

  const { year, month } = parseMonthKey(monthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const leadingEmpty = weekStart === 'mon' ? (firstDow + 6) % 7 : firstDow

  const dayHeaders =
    weekStart === 'mon'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDaysCalendar(weekAnchorKey, i))
  }, [weekAnchorKey])

  const agendaGroups = useMemo(() => {
    const keys = [...byDate.keys()]
      .filter((k) => k >= todayParts.dateKey)
      .sort()
      .slice(0, 21)
    return keys.map((k) => ({ dateKey: k, items: byDate.get(k) ?? [] }))
  }, [byDate, todayParts.dateKey])

  const stepMonth = (delta: number) => {
    const dt = new Date(year, month - 1 + delta, 1)
    setMonthKey(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="bujo-card">
      <div className="bujo-header-strip flex-wrap">
        <div className="flex items-center gap-2 tracking-normal normal-case">
          <button
            type="button"
            onClick={() =>
              mode === 'week'
                ? setWeekAnchorKey(addDaysCalendar(weekAnchorKey, -7))
                : stepMonth(-1)
            }
            className="p-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer"
            aria-label="Previous"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-extrabold">
            {mode === 'week'
              ? `Week of ${weekAnchorKey}`
              : mode === 'agenda'
                ? 'Upcoming Agenda'
                : `${getMonthName(month)} ${year}`}
          </span>
          <button
            type="button"
            onClick={() =>
              mode === 'week'
                ? setWeekAnchorKey(addDaysCalendar(weekAnchorKey, 7))
                : stepMonth(1)
            }
            className="p-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer"
            aria-label="Next"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1 tracking-normal normal-case">
          {(['month', 'week', 'agenda'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-0.5 rounded text-[10px] font-bold capitalize cursor-pointer ${
                mode === m
                  ? 'bg-[var(--title-green)] text-white'
                  : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="p-3">
        {mode === 'month' && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--text-muted)]">
              {dayHeaders.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingEmpty }, (_, i) => (
                <div key={`empty-${i}`} className="min-h-[78px] rounded-xl bg-[var(--bg-subtle)]/30" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dayNum = i + 1
                const dk = formatDateKeyParts(year, month, dayNum)
                const items = byDate.get(dk) ?? []
                const isToday = dk === todayParts.dateKey
                return (
                  <div
                    key={dk}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const rid = e.dataTransfer.getData('text/reminder-id')
                      if (rid) onRescheduleDate(rid, dk)
                    }}
                    className={`min-h-[78px] p-1.5 rounded-xl border flex flex-col gap-1 smooth-transition ${
                      isToday
                        ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/35'
                        : 'border-[var(--border-cell)] bg-[var(--bg-subtle)]/40 hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] font-extrabold ${isToday ? 'text-[var(--title-green)]' : ''}`}>
                        {dayNum}
                      </span>
                      <button
                        type="button"
                        onClick={() => onClickDayAdd(dk)}
                        aria-label={`Add reminder on ${dk}`}
                        className="p-0.5 rounded hover:bg-[var(--bg-card)] text-[var(--text-muted)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      {items.slice(0, 3).map((r) => {
                        const cat = catMap.get(r.categoryId)
                        return (
                          <button
                            key={r.id}
                            type="button"
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('text/reminder-id', r.id)}
                            onClick={() => onSelectReminder(r)}
                            className={`w-full px-1 py-0.5 rounded text-[9px] font-bold text-left truncate flex items-center gap-1 cursor-pointer ${
                              r.status === 'completed' ? 'line-through opacity-55' : ''
                            }`}
                            style={{
                              backgroundColor: `${cat?.color ?? '#9B8AE6'}25`,
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat?.color ?? '#9B8AE6' }}
                            />
                            <span className="truncate">{r.title}</span>
                          </button>
                        )
                      })}
                      {items.length > 3 && (
                        <div className="text-[9px] text-[var(--text-muted)] font-bold pl-1">
                          +{items.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              Tip: Drag any reminder pill onto another day to reschedule it, or click + to add on that day.
            </div>
          </div>
        )}

        {mode === 'week' && (
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
            {weekDays.map((dk) => {
              const items = byDate.get(dk) ?? []
              return (
                <div
                  key={dk}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const rid = e.dataTransfer.getData('text/reminder-id')
                    if (rid) onRescheduleDate(rid, dk)
                  }}
                  className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-1.5 min-h-[140px]"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{dk.slice(5)}</span>
                    <button
                      type="button"
                      onClick={() => onClickDayAdd(dk)}
                      className="p-0.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {items.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/reminder-id', r.id)}
                      onClick={() => onSelectReminder(r)}
                      className="w-full p-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] text-left text-[11px] font-semibold truncate cursor-pointer"
                    >
                      {catMap.get(r.categoryId)?.emoji} {r.title}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        )}

        {mode === 'agenda' && (
          <div className="space-y-2 max-h-[420px] overflow-y-auto thin-scroll">
            {agendaGroups.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                No upcoming reminders in agenda.
              </div>
            ) : (
              agendaGroups.map((grp) => (
                <div key={grp.dateKey} className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-1.5">
                  <div className="text-xs font-extrabold text-[var(--title-green)]">{grp.dateKey}</div>
                  {grp.items.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectReminder(r)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-cell)] flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-semibold truncate">
                        {catMap.get(r.categoryId)?.emoji} {r.title}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {r.allDay ? 'All day' : r.dueTime}
                      </span>
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
