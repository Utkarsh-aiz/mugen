import { getDaysInMonth, getTodayParts } from './calendar'
import { addDaysCalendar, getReminderDueUtcMs, parseDateKeyParts } from './reminderRecurrence'
import type { ReminderCategory, ReminderItem, RemindersStore } from '../types/reminders'

export interface ReminderHeatmapCell {
  dateKey: string
  month: number
  day: number
  count: number
  amountPaid: number
  level: 0 | 1 | 2 | 3 | 4
}

export interface RemindersAnalyticsData {
  totalActive: number
  dueTodayCount: number
  overdueCount: number
  completedThisMonthCount: number
  onTimeCount: number
  lateCount: number
  missedCount: number
  onTimeRatePct: number
  amountDueWeek: number
  amountDueMonth: number
  totalPaidThisMonth: number
  totalPaidThisYear: number
  subscriptionsMonthlyCost: number
  subscriptionsYearlyCost: number
  categoryBreakdown: Array<{
    categoryId: string
    name: string
    emoji: string
    color: string
    activeCount: number
    totalCount: number
    amountTotal: number
  }>
  monthlyBillsSeries: Array<{
    monthKey: string
    label: string
    dueTotal: number
    paidTotal: number
    count: number
  }>
  dayOfWeekCounts: number[] // Sun..Sat
  busyMonthsAhead: Array<{
    monthKey: string
    label: string
    count: number
    amount: number
  }>
  insights: string[]
}

export function isReminderOverdue(r: ReminderItem, nowMs: number = Date.now()): boolean {
  if (r.deletedAt || r.archived || r.status !== 'active') return false
  if (r.allDay) {
    const todayKey = getTodayParts(new Date(nowMs)).dateKey
    return r.dueDate < todayKey
  }
  return getReminderDueUtcMs(r) < nowMs
}

export function getReminderAmount(r: ReminderItem): number {
  const amt = r.metadata.amount ?? r.metadata.premium ?? 0
  return typeof amt === 'number' && Number.isFinite(amt) ? amt : 0
}

export function computeSubscriptionAnnualCost(r: ReminderItem): number {
  const amt = getReminderAmount(r)
  if (amt <= 0) return 0
  const cycle = r.metadata.billingCycle ?? (r.recurrence.kind === 'yearly' ? 'yearly' : r.recurrence.kind === 'quarterly' ? 'quarterly' : r.recurrence.kind === 'weekly' ? 'weekly' : 'monthly')
  if (cycle === 'weekly') return amt * 52
  if (cycle === 'quarterly') return amt * 4
  if (cycle === 'yearly') return amt
  return amt * 12
}

export function computeRemindersAnalytics(
  store: RemindersStore,
  nowMs: number = Date.now(),
): RemindersAnalyticsData {
  const today = getTodayParts(new Date(nowMs))
  const todayKey = today.dateKey
  const weekAheadKey = addDaysCalendar(todayKey, 7)
  const monthPrefix = today.monthKey
  const yearPrefix = String(today.year)

  const live = store.reminders.filter((r) => !r.deletedAt && !r.archived)
  const active = live.filter((r) => r.status === 'active')
  const overdue = active.filter((r) => isReminderOverdue(r, nowMs))
  const dueToday = active.filter((r) => r.dueDate === todayKey)
  const completed = live.filter((r) => r.status === 'completed')
  const completedThisMonth = completed.filter(
    (r) => (r.completedAt ?? '').slice(0, 7) === monthPrefix,
  )

  let onTimeCount = 0
  let lateCount = 0
  for (const r of completed) {
    if (r.completedOnTime === false) lateCount += 1
    else onTimeCount += 1
  }
  const missedCount = overdue.length
  const totalEvaluated = onTimeCount + lateCount + missedCount
  const onTimeRatePct =
    totalEvaluated > 0 ? Math.round((onTimeCount / totalEvaluated) * 100) : 100

  let amountDueWeek = 0
  let amountDueMonth = 0
  for (const r of active) {
    const amt = getReminderAmount(r)
    if (amt <= 0) continue
    if (r.dueDate <= weekAheadKey) amountDueWeek += amt
    if (r.dueDate.startsWith(monthPrefix)) amountDueMonth += amt
  }

  let totalPaidThisMonth = 0
  let totalPaidThisYear = 0
  for (const r of live) {
    for (const p of r.paymentHistory) {
      if (p.paidAtIso.startsWith(monthPrefix)) totalPaidThisMonth += p.amount
      if (p.paidAtIso.startsWith(yearPrefix)) totalPaidThisYear += p.amount
    }
  }

  const subs = active.filter((r) => r.categoryId === 'subscriptions')
  const subscriptionsYearlyCost = subs.reduce(
    (sum, r) => sum + computeSubscriptionAnnualCost(r),
    0,
  )
  const subscriptionsMonthlyCost = Math.round(subscriptionsYearlyCost / 12)

  // Category breakdown
  const catMap = new Map<string, ReminderCategory>(
    store.categories.map((c) => [c.id, c]),
  )
  const catAgg = new Map<
    string,
    { activeCount: number; totalCount: number; amountTotal: number }
  >()
  for (const r of live) {
    const cur = catAgg.get(r.categoryId) ?? {
      activeCount: 0,
      totalCount: 0,
      amountTotal: 0,
    }
    cur.totalCount += 1
    if (r.status === 'active') cur.activeCount += 1
    cur.amountTotal += getReminderAmount(r)
    catAgg.set(r.categoryId, cur)
  }
  const categoryBreakdown = [...catAgg.entries()]
    .map(([categoryId, stats]) => {
      const cat = catMap.get(categoryId)
      return {
        categoryId,
        name: cat?.name ?? categoryId,
        emoji: cat?.emoji ?? '✨',
        color: cat?.color ?? '#9CA3AF',
        ...stats,
      }
    })
    .sort((a, b) => b.totalCount - a.totalCount)

  // Monthly bills/spending series (past 5 months + current month)
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthlyBillsSeries: RemindersAnalyticsData['monthlyBillsSeries'] = []
  for (let offset = -5; offset <= 0; offset++) {
    const dt = new Date(today.year, today.month - 1 + offset, 1)
    const mk = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    const label = shortMonths[dt.getMonth()]
    let dueTotal = 0
    let paidTotal = 0
    let count = 0
    for (const r of live) {
      if (r.dueDate.startsWith(mk)) {
        dueTotal += getReminderAmount(r)
        count += 1
      }
      for (const p of r.paymentHistory) {
        if (p.paidAtIso.startsWith(mk)) paidTotal += p.amount
      }
    }
    monthlyBillsSeries.push({ monthKey: mk, label, dueTotal, paidTotal, count })
  }

  // Day of week distribution (Sun..Sat)
  const dayOfWeekCounts = [0, 0, 0, 0, 0, 0, 0]
  for (const r of live) {
    const p = parseDateKeyParts(r.dueDate)
    const dow = new Date(Date.UTC(p.year, p.month - 1, p.day, 12)).getUTCDay()
    dayOfWeekCounts[dow] += 1
  }

  // Busy months ahead (next 6 months)
  const busyMonthsAhead: RemindersAnalyticsData['busyMonthsAhead'] = []
  for (let offset = 0; offset < 6; offset++) {
    const dt = new Date(today.year, today.month - 1 + offset, 1)
    const mk = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
    const label = `${shortMonths[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`
    const matching = active.filter((r) => r.dueDate.startsWith(mk))
    busyMonthsAhead.push({
      monthKey: mk,
      label,
      count: matching.length,
      amount: matching.reduce((s, r) => s + getReminderAmount(r), 0),
    })
  }

  // Friendly Insights
  const insights: string[] = []
  const billRems = completed.filter((r) =>
    ['bills', 'utilities', 'emi'].includes(r.categoryId),
  )
  if (billRems.length > 0) {
    const onTimeBills = billRems.filter((r) => r.completedOnTime !== false).length
    const pct = Math.round((onTimeBills / billRems.length) * 100)
    insights.push(`You pay ${pct}% of bills on time.`)
  }
  const busiestAhead = [...busyMonthsAhead].sort((a, b) => b.count - a.count)[0]
  if (busiestAhead && busiestAhead.count > 0) {
    insights.push(
      `${busiestAhead.label} has ${busiestAhead.count} reminder${busiestAhead.count === 1 ? '' : 's'} due.`,
    )
  }
  if (subscriptionsYearlyCost > 0) {
    insights.push(
      `Subscriptions cost ${store.settings.currency}${subscriptionsYearlyCost.toLocaleString()} per year.`,
    )
  }
  const sixtyDaysOut = addDaysCalendar(todayKey, 60)
  const expiringSoon = active.filter(
    (r) =>
      (r.categoryId === 'documents' || r.categoryId === 'insurance') &&
      r.dueDate >= todayKey &&
      r.dueDate <= sixtyDaysOut,
  )
  if (expiringSoon.length > 0) {
    insights.push(
      `${expiringSoon.length} document/policy item${expiringSoon.length === 1 ? '' : 's'} due in 60 days.`,
    )
  }
  if (insights.length === 0) {
    insights.push('Stay ahead — add bills, renewals, or daily reminders to see insights.')
  }

  return {
    totalActive: active.length,
    dueTodayCount: dueToday.length,
    overdueCount: overdue.length,
    completedThisMonthCount: completedThisMonth.length,
    onTimeCount,
    lateCount,
    missedCount,
    onTimeRatePct,
    amountDueWeek,
    amountDueMonth,
    totalPaidThisMonth,
    totalPaidThisYear,
    subscriptionsMonthlyCost,
    subscriptionsYearlyCost,
    categoryBreakdown,
    monthlyBillsSeries,
    dayOfWeekCounts,
    busyMonthsAhead,
    insights,
  }
}

export function buildYearlyReminderHeatmap(
  store: RemindersStore,
  year: number,
  mode: 'completed' | 'due',
): ReminderHeatmapCell[] {
  const counts = new Map<string, { count: number; amountPaid: number }>()
  for (const r of store.reminders) {
    if (r.deletedAt) continue
    if (mode === 'completed') {
      if (r.status === 'completed' && r.completedAt) {
        const dk = r.completedAt.slice(0, 10)
        if (dk.startsWith(`${year}-`)) {
          const cur = counts.get(dk) ?? { count: 0, amountPaid: 0 }
          cur.count += 1
          cur.amountPaid += getReminderAmount(r)
          counts.set(dk, cur)
        }
      }
      for (const p of r.paymentHistory) {
        const dk = p.paidAtIso.slice(0, 10)
        if (dk.startsWith(`${year}-`)) {
          const cur = counts.get(dk) ?? { count: 0, amountPaid: 0 }
          cur.amountPaid += p.amount
          counts.set(dk, cur)
        }
      }
    } else {
      if (r.dueDate.startsWith(`${year}-`)) {
        const cur = counts.get(r.dueDate) ?? { count: 0, amountPaid: 0 }
        cur.count += 1
        cur.amountPaid += getReminderAmount(r)
        counts.set(r.dueDate, cur)
      }
    }
  }

  const cells: ReminderHeatmapCell[] = []
  for (let m = 1; m <= 12; m++) {
    const dim = getDaysInMonth(year, m)
    for (let d = 1; d <= dim; d++) {
      const dk = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const hit = counts.get(dk) ?? { count: 0, amountPaid: 0 }
      const level: 0 | 1 | 2 | 3 | 4 =
        hit.count === 0 ? 0 : hit.count === 1 ? 1 : hit.count === 2 ? 2 : hit.count <= 4 ? 3 : 4
      cells.push({
        dateKey: dk,
        month: m,
        day: d,
        count: hit.count,
        amountPaid: hit.amountPaid,
        level,
      })
    }
  }
  return cells
}
