import type {
  ReminderCategory,
  ReminderPriority,
  ReminderRecurrenceRule,
  ReminderItem,
} from '../types/reminders'
import { getDaysInMonth, getTodayParts } from './calendar'

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function parseDateKeyParts(dateKey: string): {
  year: number
  month: number
  day: number
} {
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    const today = getTodayParts()
    return { year: today.year, month: today.month, day: today.day }
  }
  return { year: y, month: m, day: d }
}

export function formatDateKeyParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function addDaysCalendar(dateKey: string, days: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey)
  // Use UTC noon to avoid local DST shifts when stepping calendar days
  const dt = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0))
  return formatDateKeyParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function addMonthsCalendar(
  dateKey: string,
  monthsDelta: number,
  options?: { anchorDay?: number; lastDay?: boolean },
): string {
  const { year, month, day } = parseDateKeyParts(dateKey)
  const zeroBasedMonth = month - 1 + monthsDelta
  const targetYear = year + Math.floor(zeroBasedMonth / 12)
  const targetMonthZero = ((zeroBasedMonth % 12) + 12) % 12
  const targetMonth = targetMonthZero + 1
  const maxDay = getDaysInMonth(targetYear, targetMonth)

  if (options?.lastDay) {
    return formatDateKeyParts(targetYear, targetMonth, maxDay)
  }

  const desiredDay = options?.anchorDay ?? day
  const clampedDay = Math.min(Math.max(1, desiredDay), maxDay)
  return formatDateKeyParts(targetYear, targetMonth, clampedDay)
}

/**
 * Converts a calendar date + local HH:mm in a target IANA timezone into an exact UTC epoch ms,
 * handling DST jumps deterministically without 24h drift.
 */
export function zonedDateTimeToUtcMs(
  dateKey: string,
  timeStr: string | null,
  timeZone: string = getLocalTimeZone(),
  allDay = false,
): number {
  const { year, month, day } = parseDateKeyParts(dateKey)
  const [hh, mm] = allDay || !timeStr
    ? [9, 0]
    : timeStr.split(':').map((n) => Number(n))
  const hour = Number.isFinite(hh) ? hh : 9
  const minute = Number.isFinite(mm) ? mm : 0

  if (typeof Intl === 'undefined' || !timeZone) {
    return new Date(year, month - 1, day, hour, minute, 0, 0).getTime()
  }

  try {
    // Initial UTC guess
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0)
    const getOffsetMs = (utcMs: number): number => {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
      const parts = dtf.formatToParts(new Date(utcMs))
      const getNum = (t: string) =>
        Number(parts.find((p) => p.type === t)?.value ?? 0)
      let pHour = getNum('hour')
      if (pHour === 24) pHour = 0
      const asUtc = Date.UTC(
        getNum('year'),
        getNum('month') - 1,
        getNum('day'),
        pHour,
        getNum('minute'),
        getNum('second'),
      )
      return asUtc - utcMs
    }

    const offset1 = getOffsetMs(utcGuess)
    let resolved = utcGuess - offset1
    const offset2 = getOffsetMs(resolved)
    if (offset2 !== offset1) {
      resolved = utcGuess - offset2
    }
    return resolved
  } catch {
    return new Date(year, month - 1, day, hour, minute, 0, 0).getTime()
  }
}

export function getReminderDueUtcMs(reminder: Pick<ReminderItem, 'dueDate' | 'dueTime' | 'allDay' | 'timeZone'>): number {
  return zonedDateTimeToUtcMs(
    reminder.dueDate,
    reminder.dueTime,
    reminder.timeZone || getLocalTimeZone(),
    reminder.allDay,
  )
}

export function computeNextRecurrenceDate(
  currentDateKey: string,
  rule: ReminderRecurrenceRule,
): string | null {
  if (!rule || rule.kind === 'none') return null
  const interval = Math.max(1, Math.floor(rule.interval || 1))
  const { day } = parseDateKeyParts(currentDateKey)
  const anchorDay = rule.anchorDay ?? day
  const lastDay = rule.monthlyMode === 'last_day'

  let nextDate: string
  switch (rule.kind) {
    case 'daily':
      nextDate = addDaysCalendar(currentDateKey, interval)
      break
    case 'weekly': {
      const weekdays = (rule.weekdays ?? []).filter((w) => w >= 0 && w <= 6)
      if (weekdays.length === 0) {
        nextDate = addDaysCalendar(currentDateKey, 7 * interval)
      } else {
        const sorted = [...new Set(weekdays)].sort((a, b) => a - b)
        const { year, month, day: curDay } = parseDateKeyParts(currentDateKey)
        const curDow = new Date(Date.UTC(year, month - 1, curDay, 12)).getUTCDay()
        const nextSameWeek = sorted.find((w) => w > curDow)
        if (nextSameWeek !== undefined) {
          nextDate = addDaysCalendar(currentDateKey, nextSameWeek - curDow)
        } else {
          const daysUntilNextWeekFirst = 7 * interval - curDow + sorted[0]
          nextDate = addDaysCalendar(currentDateKey, daysUntilNextWeekFirst)
        }
      }
      break
    }
    case 'monthly':
      nextDate = addMonthsCalendar(currentDateKey, interval, { anchorDay, lastDay })
      break
    case 'quarterly':
      nextDate = addMonthsCalendar(currentDateKey, 3 * interval, { anchorDay, lastDay })
      break
    case 'half_yearly':
      nextDate = addMonthsCalendar(currentDateKey, 6 * interval, { anchorDay, lastDay })
      break
    case 'yearly':
      nextDate = addMonthsCalendar(currentDateKey, 12 * interval, { anchorDay, lastDay })
      break
    case 'every_n':
    case 'custom': {
      const unit = rule.unit ?? 'days'
      if (unit === 'days') {
        nextDate = addDaysCalendar(currentDateKey, interval)
      } else if (unit === 'weeks') {
        nextDate = addDaysCalendar(currentDateKey, interval * 7)
      } else if (unit === 'months') {
        nextDate = addMonthsCalendar(currentDateKey, interval, { anchorDay, lastDay })
      } else {
        nextDate = addMonthsCalendar(currentDateKey, interval * 12, { anchorDay, lastDay })
      }
      break
    }
    default:
      return null
  }

  if (rule.endDate && nextDate > rule.endDate) {
    return null
  }
  return nextDate
}

export function spawnNextReminderOccurrence(
  reminder: ReminderItem,
  newId: string,
  nowIso: string = new Date().toISOString(),
): ReminderItem | null {
  if (reminder.recurrence.kind === 'none') return null
  const anchorDay =
    reminder.recurrence.anchorDay ?? parseDateKeyParts(reminder.dueDate).day
  const nextRule: ReminderRecurrenceRule = {
    ...reminder.recurrence,
    anchorDay,
  }
  const nextDate = computeNextRecurrenceDate(reminder.dueDate, nextRule)
  if (!nextDate) return null

  return {
    ...reminder,
    id: newId,
    dueDate: nextDate,
    recurrence: nextRule,
    status: 'active',
    completedAt: null,
    completedOnTime: null,
    snoozedUntilIso: null,
    escalationCount: 0,
    lastEscalatedAtIso: null,
    checklist: reminder.checklist.map((c) => ({ ...c, done: false })),
    createdAt: nowIso,
    updatedAt: nowIso,
  }
}

export interface ParsedQuickReminder {
  title: string
  dueDate: string
  dueTime: string | null
  allDay: boolean
  priority: ReminderPriority
  categoryId: string | null
  tags: string[]
  amount: number | null
  currency: string | null
  recurrence: ReminderRecurrenceRule
}

/**
 * Natural language quick-add parser:
 * e.g. "Pay electricity bill 1500 on 5th every month 9am #bills !high"
 */
export function parseQuickReminderInput(
  rawText: string,
  categories: ReminderCategory[],
  defaultCurrency = '₹',
  now: Date = new Date(),
): ParsedQuickReminder {
  let text = rawText.trim()
  const todayParts = getTodayParts(now)
  const todayKey = todayParts.dateKey

  // Priority (!critical, !high, !medium, !low)
  let priority: ReminderPriority = 'medium'
  text = text.replace(/\s*!(critical|urgent|high|med|medium|low)\b/gi, (_, p: string) => {
    const lower = p.toLowerCase()
    if (lower === 'urgent' || lower === 'critical') priority = 'critical'
    else if (lower === 'med') priority = 'medium'
    else priority = lower as ReminderPriority
    return ' '
  })

  // Hashtags & @category
  const tags: string[] = []
  let matchedCategoryId: string | null = null
  text = text.replace(/\s*[#@]([a-z0-9_-]+)/gi, (full, word: string) => {
    const clean = word.toLowerCase()
    const hit = categories.find(
      (c) =>
        c.id.toLowerCase() === clean ||
        c.name.toLowerCase().includes(clean),
    )
    if (full.trim().startsWith('@') && hit) {
      matchedCategoryId = hit.id
    } else {
      if (!tags.includes(clean)) tags.push(clean)
      if (!matchedCategoryId && hit) matchedCategoryId = hit.id
    }
    return ' '
  })

  // Recurrence rules
  const recurrence: ReminderRecurrenceRule = {
    kind: 'none',
    interval: 1,
  }

  if (/\blast\s+day\s+(?:of\s+)?(?:every\s+month|monthly)\b/i.test(text)) {
    recurrence.kind = 'monthly'
    recurrence.monthlyMode = 'last_day'
    text = text.replace(/\blast\s+day\s+(?:of\s+)?(?:every\s+month|monthly)\b/gi, ' ')
  } else {
    text = text.replace(
      /\bevery\s+(\d+)\s+(days?|weeks?|months?|years?)\b/gi,
      (_, nStr: string, unitRaw: string) => {
        const n = Math.max(1, Number(nStr) || 1)
        const u = unitRaw.toLowerCase()
        recurrence.kind = 'every_n'
        recurrence.interval = n
        recurrence.unit = u.startsWith('day')
          ? 'days'
          : u.startsWith('week')
            ? 'weeks'
            : u.startsWith('month')
              ? 'months'
              : 'years'
        return ' '
      },
    )
    text = text.replace(
      /\b(?:every\s+day|daily|every\s+week|weekly|every\s+month|monthly|quarterly|half-?yearly|every\s+year|yearly|annually)\b/gi,
      (m: string) => {
        const lower = m.toLowerCase()
        if (lower.includes('day') || lower === 'daily') recurrence.kind = 'daily'
        else if (lower.includes('week')) recurrence.kind = 'weekly'
        else if (lower.includes('month')) recurrence.kind = 'monthly'
        else if (lower.includes('quarter')) recurrence.kind = 'quarterly'
        else if (lower.includes('half')) recurrence.kind = 'half_yearly'
        else if (lower.includes('year') || lower === 'annually') recurrence.kind = 'yearly'
        return ' '
      },
    )
  }

  // Time (e.g., 9am, 14:30, at 9:15pm)
  let dueTime: string | null = null
  text = text.replace(
    /\s*\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi,
    (match, hhRaw: string, mmRaw: string | undefined, ampm: string | undefined) => {
      if (!mmRaw && !ampm) return match
      let hh = Number(hhRaw)
      const mm = Number(mmRaw ?? '0')
      if (hh > 23 || mm > 59) return match
      if (ampm) {
        const lower = ampm.toLowerCase()
        if (lower === 'pm' && hh < 12) hh += 12
        if (lower === 'am' && hh === 12) hh = 0
      }
      dueTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      return ' '
    },
  )

  // Date: "on 5th", "15th March", "today", "tomorrow", "YYYY-MM-DD", "+3d", weekdays
  let dueDate: string = todayKey
  let dateMatched = false

  // "on 5th" or "5th March" / "15 March"
  const monthNames = [
    'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
  ]
  text = text.replace(
    /\s*\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi,
    (_, dStr: string, mStr: string) => {
      const mIdx = monthNames.findIndex((mn) => mStr.toLowerCase().startsWith(mn)) + 1
      const dNum = Math.min(getDaysInMonth(todayParts.year, mIdx), Math.max(1, Number(dStr)))
      let year = todayParts.year
      const candidate = formatDateKeyParts(year, mIdx, dNum)
      if (candidate < todayKey) year += 1
      dueDate = formatDateKeyParts(year, mIdx, Math.min(getDaysInMonth(year, mIdx), dNum))
      dateMatched = true
      return ' '
    },
  )

  if (!dateMatched) {
    text = text.replace(
      /\s*\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)\b/gi,
      (_, dStr: string) => {
        const dNum = Math.max(1, Math.min(31, Number(dStr)))
        recurrence.anchorDay = dNum
        const maxThisMonth = getDaysInMonth(todayParts.year, todayParts.month)
        const thisMonthCandidate = formatDateKeyParts(
          todayParts.year,
          todayParts.month,
          Math.min(dNum, maxThisMonth),
        )
        if (thisMonthCandidate >= todayKey) {
          dueDate = thisMonthCandidate
        } else {
          dueDate = addMonthsCalendar(
            formatDateKeyParts(todayParts.year, todayParts.month, 1),
            1,
            { anchorDay: dNum },
          )
        }
        dateMatched = true
        return ' '
      },
    )
  }

  if (!dateMatched) {
    text = text.replace(
      /\s*\b(today|tomorrow|tmr|\+\d+d|\d{4}-\d{2}-\d{2}|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi,
      (m: string) => {
        const lower = m.trim().toLowerCase()
        if (lower === 'today') {
          dueDate = todayKey
        } else if (lower === 'tomorrow' || lower === 'tmr') {
          dueDate = addDaysCalendar(todayKey, 1)
        } else if (lower.startsWith('+')) {
          dueDate = addDaysCalendar(todayKey, Number(lower.slice(1, -1)) || 1)
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(lower)) {
          dueDate = lower
        } else {
          const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
          const targetIdx = dayNames.findIndex((d) => lower.startsWith(d))
          if (targetIdx >= 0) {
            const curIdx = now.getDay()
            let diff = targetIdx - curIdx
            if (diff <= 0) diff += 7
            dueDate = addDaysCalendar(todayKey, diff)
          }
        }
        dateMatched = true
        return ' '
      },
    )
  }

  if (recurrence.monthlyMode === 'last_day') {
    const p = parseDateKeyParts(dueDate)
    dueDate = formatDateKeyParts(p.year, p.month, getDaysInMonth(p.year, p.month))
  }

  // Amount extraction (₹1500, $50, INR 1500, or standalone amount number like "bill 1500")
  let amount: number | null = null
  let currency: string | null = null
  text = text.replace(
    /(?:^|\s)(₹|\$|€|£|INR|USD|EUR|GBP)\s*(\d+(?:[.,]\d{1,2})?)\b/i,
    (_, cur: string, amt: string) => {
      currency = cur.toUpperCase() === 'INR' ? '₹' : cur.toUpperCase() === 'USD' ? '$' : cur
      amount = Number(amt.replace(',', '.'))
      return ' '
    },
  )

  if (amount === null) {
    // Match trailing or mid-sentence numeric amount >= 10 when not already consumed by date/time
    text = text.replace(/(?:^|\s)(\d{2,7}(?:\.\d{1,2})?)(?=\s|$)/, (_, amt: string) => {
      amount = Number(amt)
      currency = defaultCurrency
      return ' '
    })
  }

  // Auto-infer category from keywords if not explicitly tagged
  const cleanTitle = text.replace(/\s+/g, ' ').trim() || rawText.trim()
  if (!matchedCategoryId) {
    const lowerTitle = cleanTitle.toLowerCase()
    if (/electricity|water|wifi|internet|broadband|gas|rent|recharge/.test(lowerTitle)) {
      matchedCategoryId = 'utilities'
    } else if (/insurance|policy|premium/.test(lowerTitle)) {
      matchedCategoryId = 'insurance'
    } else if (/netflix|spotify|prime|subscription|icloud|youtube/.test(lowerTitle)) {
      matchedCategoryId = 'subscriptions'
    } else if (/emi|loan|credit card|card bill/.test(lowerTitle)) {
      matchedCategoryId = 'emi'
    } else if (/tax|itr|gst|puc|registration/.test(lowerTitle)) {
      matchedCategoryId = 'taxes'
    } else if (/medicine|pill|doctor|checkup|vaccine|refill/.test(lowerTitle)) {
      matchedCategoryId = 'health'
    } else if (/birthday|anniversary/.test(lowerTitle)) {
      matchedCategoryId = 'birthdays'
    } else if (/flight|train|boarding|hotel|check-?in/.test(lowerTitle)) {
      matchedCategoryId = 'travel'
    } else if (/passport|visa|warranty|domain|hosting/.test(lowerTitle)) {
      matchedCategoryId = 'documents'
    } else if (/exam|test|viva/.test(lowerTitle)) {
      matchedCategoryId = 'exams'
    } else if (/pay|bill|invoice/.test(lowerTitle)) {
      matchedCategoryId = 'bills'
    }
  }

  return {
    title: cleanTitle,
    dueDate,
    dueTime,
    allDay: dueTime === null,
    priority,
    categoryId: matchedCategoryId,
    tags,
    amount,
    currency,
    recurrence,
  }
}

export function buildGoogleCalendarUrl(reminder: ReminderItem): string {
  const { year, month, day } = parseDateKeyParts(reminder.dueDate)
  const pad = (n: number) => String(n).padStart(2, '0')
  let datesParam: string
  if (reminder.allDay || !reminder.dueTime) {
    const start = `${year}${pad(month)}${pad(day)}`
    const nextDay = addDaysCalendar(reminder.dueDate, 1)
    const np = parseDateKeyParts(nextDay)
    const end = `${np.year}${pad(np.month)}${pad(np.day)}`
    datesParam = `${start}/${end}`
  } else {
    const startUtc = new Date(getReminderDueUtcMs(reminder))
    const endUtc = new Date(startUtc.getTime() + 30 * 60_000)
    const fmtUtc = (d: Date) =>
      `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`
    datesParam = `${fmtUtc(startUtc)}/${fmtUtc(endUtc)}`
  }

  const detailsParts = [
    reminder.description,
    reminder.metadata.amount
      ? `Amount: ${reminder.metadata.currency ?? ''}${reminder.metadata.amount}`
      : '',
    reminder.url ? `Link: ${reminder.url}` : '',
    reminder.notes,
  ].filter(Boolean)

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: reminder.title,
    dates: datesParam,
    details: detailsParts.join('\n'),
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function exportRemindersToIcs(reminders: ReminderItem[]): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MUGEN//Reminders//EN',
    'CALSCALE:GREGORIAN',
  ]

  for (const r of reminders) {
    if (r.deletedAt) continue
    const { year, month, day } = parseDateKeyParts(r.dueDate)
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${r.id}@mugen.app`)
    lines.push(`SUMMARY:${esc(r.title)}`)
    if (r.allDay || !r.dueTime) {
      lines.push(`DTSTART;VALUE=DATE:${year}${pad(month)}${pad(day)}`)
    } else {
      const start = new Date(getReminderDueUtcMs(r))
      const end = new Date(start.getTime() + 30 * 60_000)
      const fmtUtc = (d: Date) =>
        `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`
      lines.push(`DTSTART:${fmtUtc(start)}`)
      lines.push(`DTEND:${fmtUtc(end)}`)
    }
    if (r.description) lines.push(`DESCRIPTION:${esc(r.description)}`)
    if (r.url) lines.push(`URL:${r.url}`)
    lines.push(`PRIORITY:${r.priority === 'critical' ? 1 : r.priority === 'high' ? 3 : r.priority === 'medium' ? 5 : 9}`)
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

export function importRemindersFromIcs(
  icsText: string,
  defaultCategoryId = 'custom',
): Array<Pick<ReminderItem, 'title' | 'description' | 'dueDate' | 'dueTime' | 'allDay' | 'url'>> {
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\r/g, '')
  const events = unfolded.split('BEGIN:VEVENT').slice(1)
  const out: Array<
    Pick<ReminderItem, 'title' | 'description' | 'dueDate' | 'dueTime' | 'allDay' | 'url'>
  > = []

  void defaultCategoryId

  for (const rawBlock of events) {
    const block = rawBlock.split('END:VEVENT')[0] ?? ''
    const getField = (name: string) => {
      const match = block.match(new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, 'm'))
      return match?.[1]?.trim() ?? ''
    }
    const summary = getField('SUMMARY')
      .replace(/\\n/g, '\n')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
    const dtStart = getField('DTSTART')
    if (!summary || !dtStart) continue

    let dueDate = getTodayParts().dateKey
    let dueTime: string | null = null
    let allDay = true

    const dateOnly = dtStart.match(/^(\d{4})(\d{2})(\d{2})$/)
    const dateTime = dtStart.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/)
    if (dateOnly) {
      dueDate = `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`
      allDay = true
    } else if (dateTime) {
      if (dtStart.endsWith('Z')) {
        const dt = new Date(
          Date.UTC(
            Number(dateTime[1]),
            Number(dateTime[2]) - 1,
            Number(dateTime[3]),
            Number(dateTime[4]),
            Number(dateTime[5]),
          ),
        )
        dueDate = getTodayParts(dt).dateKey
        dueTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
      } else {
        dueDate = `${dateTime[1]}-${dateTime[2]}-${dateTime[3]}`
        dueTime = `${dateTime[4]}:${dateTime[5]}`
      }
      allDay = false
    }

    out.push({
      title: summary,
      description: getField('DESCRIPTION').replace(/\\n/g, '\n'),
      dueDate,
      dueTime,
      allDay,
      url: getField('URL') || undefined,
    })
  }

  return out
}
