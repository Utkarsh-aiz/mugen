import type { MonthData, SyncBundle } from '../types/habit'
import type { GoalsTasksStore } from '../types/goalsTasks'
import type { NotesStore } from '../types/notes'
import type { RemindersStore } from '../types/reminders'
import type { TimerStore } from '../types/timer'

function parseIsoMs(iso?: string): number {
  if (!iso) return 0
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : 0
}

/**
 * Merges a local SyncBundle and a remote SyncBundle deterministically.
 * - Real user data always takes precedence over untouched sample data.
 * - Per-month conflicts resolve by newest `updatedAt` timestamp.
 * - Settings resolve by newest `settingsUpdatedAt` timestamp.
 * - Vision images union both sides, preferring newer bundle on key collision.
 */
export function mergeSyncBundles(
  local: SyncBundle,
  remote: SyncBundle | null,
): { merged: SyncBundle; changedLocal: boolean; changedRemote: boolean } {
  if (!remote) {
    return {
      merged: local,
      changedLocal: false,
      changedRemote: true,
    }
  }

  // If local is still untouched sample data and remote has real user data, adopt remote completely.
  if (local.isSample && !remote.isSample) {
    return {
      merged: {
        ...remote,
        isSample: false,
        exportedAt: new Date().toISOString(),
      },
      changedLocal: true,
      changedRemote: false,
    }
  }

  // If remote is untouched sample data and local has real user data, push local.
  if (remote.isSample && !local.isSample) {
    return {
      merged: {
        ...local,
        isSample: false,
        exportedAt: new Date().toISOString(),
      },
      changedLocal: false,
      changedRemote: true,
    }
  }

  const allKeys = new Set([
    ...Object.keys(local.months ?? {}),
    ...Object.keys(remote.months ?? {}),
  ])

  const mergedMonths: Record<string, MonthData> = {}
  let changedLocal = false
  let changedRemote = false

  for (const key of allKeys) {
    const lMonth = local.months?.[key]
    const rMonth = remote.months?.[key]

    if (lMonth && !rMonth) {
      mergedMonths[key] = lMonth
      changedRemote = true
    } else if (rMonth && !lMonth) {
      mergedMonths[key] = rMonth
      changedLocal = true
    } else if (lMonth && rMonth) {
      const lTime = parseIsoMs(lMonth.updatedAt)
      const rTime = parseIsoMs(rMonth.updatedAt)
      if (rTime > lTime) {
        mergedMonths[key] = rMonth
        changedLocal = true
      } else if (lTime > rTime) {
        mergedMonths[key] = lMonth
        changedRemote = true
      } else {
        mergedMonths[key] = lMonth
      }
    }
  }

  const localSettingsTime = parseIsoMs(local.settingsUpdatedAt)
  const remoteSettingsTime = parseIsoMs(remote.settingsUpdatedAt)
  const useRemoteSettings = remoteSettingsTime > localSettingsTime
  if (useRemoteSettings) changedLocal = true
  else if (localSettingsTime > remoteSettingsTime) changedRemote = true

  const mergedImages: Record<string, string> = useRemoteSettings
    ? { ...(local.visionImages ?? {}), ...(remote.visionImages ?? {}) }
    : { ...(remote.visionImages ?? {}), ...(local.visionImages ?? {}) }

  // Merge Notes by item id + newest updatedAt
  let mergedNotes: NotesStore | undefined
  if (local.notes && remote.notes) {
    const mergeByTimestamp = <T extends { id: string; updatedAt: string }>(
      locArr: T[],
      remArr: T[],
    ): T[] => {
      const map = new Map<string, T>()
      for (const item of locArr) map.set(item.id, item)
      for (const rItem of remArr) {
        const existing = map.get(rItem.id)
        if (!existing) {
          map.set(rItem.id, rItem)
          changedLocal = true
        } else if (parseIsoMs(rItem.updatedAt) > parseIsoMs(existing.updatedAt)) {
          map.set(rItem.id, rItem)
          changedLocal = true
        } else if (parseIsoMs(existing.updatedAt) > parseIsoMs(rItem.updatedAt)) {
          changedRemote = true
        }
      }
      if (locArr.some((l) => !remArr.some((r) => r.id === l.id))) {
        changedRemote = true
      }
      return [...map.values()]
    }

    mergedNotes = {
      notebooks: mergeByTimestamp(local.notes.notebooks ?? [], remote.notes.notebooks ?? []),
      sections: mergeByTimestamp(local.notes.sections ?? [], remote.notes.sections ?? []),
      pages: mergeByTimestamp(local.notes.pages ?? [], remote.notes.pages ?? []),
      activePageId: local.notes.activePageId || remote.notes.activePageId || null,
    }
  } else if (remote.notes && !local.notes) {
    mergedNotes = remote.notes
    changedLocal = true
  } else if (local.notes) {
    mergedNotes = local.notes
    if (!remote.notes) changedRemote = true
  }

  // Merge Focus Timer sessions by id union + settings by newest timerUpdatedAt
  let mergedTimer: TimerStore | undefined
  if (local.timer && remote.timer) {
    const sessionMap = new Map(local.timer.sessions.map((s) => [s.id, s]))
    for (const rs of remote.timer.sessions) {
      if (!sessionMap.has(rs.id)) {
        sessionMap.set(rs.id, rs)
        changedLocal = true
      }
    }
    for (const ls of local.timer.sessions) {
      if (!remote.timer.sessions.some((rs) => rs.id === ls.id)) {
        changedRemote = true
      }
    }
    const catMap = new Map(local.timer.categories.map((c) => [c.id, c]))
    for (const rc of remote.timer.categories) {
      if (!catMap.has(rc.id)) {
        catMap.set(rc.id, rc)
        changedLocal = true
      }
    }
    const useRemoteTimerCfg =
      parseIsoMs(remote.timerUpdatedAt) > parseIsoMs(local.timerUpdatedAt)
    if (useRemoteTimerCfg) changedLocal = true
    mergedTimer = {
      settings: useRemoteTimerCfg ? remote.timer.settings : local.timer.settings,
      active: local.timer.active,
      categories: [...catMap.values()],
      sessions: [...sessionMap.values()].sort((a, b) =>
        b.startedAtIso.localeCompare(a.startedAtIso),
      ),
    }
  } else if (remote.timer && !local.timer) {
    mergedTimer = remote.timer
    changedLocal = true
  } else if (local.timer) {
    mergedTimer = local.timer
    if (!remote.timer) changedRemote = true
  }

  let mergedGoalsTasks: GoalsTasksStore | undefined
  if (local.goalsTasks && remote.goalsTasks) {
    const mergeTimestamped = <T extends { id: string; updatedAt: string }>(
      locArr: T[],
      remArr: T[],
    ): T[] => {
      const map = new Map<string, T>()
      for (const l of locArr) map.set(l.id, l)
      for (const r of remArr) {
        const cur = map.get(r.id)
        if (!cur) {
          map.set(r.id, r)
          changedLocal = true
        } else if (parseIsoMs(r.updatedAt) > parseIsoMs(cur.updatedAt)) {
          map.set(r.id, r)
          changedLocal = true
        } else if (parseIsoMs(cur.updatedAt) > parseIsoMs(r.updatedAt)) {
          changedRemote = true
        }
      }
      if (locArr.some((l) => !remArr.some((r) => r.id === l.id))) {
        changedRemote = true
      }
      return [...map.values()]
    }

    const useRemoteGtCfg =
      parseIsoMs(remote.goalsTasksUpdatedAt) > parseIsoMs(local.goalsTasksUpdatedAt)
    if (useRemoteGtCfg) changedLocal = true

    mergedGoalsTasks = {
      tasks: mergeTimestamped(local.goalsTasks.tasks ?? [], remote.goalsTasks.tasks ?? []),
      goals: mergeTimestamped(local.goalsTasks.goals ?? [], remote.goalsTasks.goals ?? []),
      categories: useRemoteGtCfg
        ? remote.goalsTasks.categories
        : local.goalsTasks.categories,
      kanbanColumns: useRemoteGtCfg
        ? remote.goalsTasks.kanbanColumns
        : local.goalsTasks.kanbanColumns,
      filterPresets: useRemoteGtCfg
        ? remote.goalsTasks.filterPresets
        : local.goalsTasks.filterPresets,
      dayPlans: {
        ...(local.goalsTasks.dayPlans ?? {}),
        ...(remote.goalsTasks.dayPlans ?? {}),
      },
      settings: useRemoteGtCfg
        ? remote.goalsTasks.settings
        : local.goalsTasks.settings,
      gamification: {
        bonusXp: Math.max(
          local.goalsTasks.gamification?.bonusXp ?? 0,
          remote.goalsTasks.gamification?.bonusXp ?? 0,
        ),
        earnedBadgeIds: [
          ...new Set([
            ...(local.goalsTasks.gamification?.earnedBadgeIds ?? []),
            ...(remote.goalsTasks.gamification?.earnedBadgeIds ?? []),
          ]),
        ],
        streakFreezesLeft: Math.max(
          local.goalsTasks.gamification?.streakFreezesLeft ?? 0,
          remote.goalsTasks.gamification?.streakFreezesLeft ?? 0,
        ),
        frozenDateKeys: [
          ...new Set([
            ...(local.goalsTasks.gamification?.frozenDateKeys ?? []),
            ...(remote.goalsTasks.gamification?.frozenDateKeys ?? []),
          ]),
        ],
        dailyQuestsClaimed: {
          ...(local.goalsTasks.gamification?.dailyQuestsClaimed ?? {}),
          ...(remote.goalsTasks.gamification?.dailyQuestsClaimed ?? {}),
        },
      },
    }
  } else if (remote.goalsTasks && !local.goalsTasks) {
    mergedGoalsTasks = remote.goalsTasks
    changedLocal = true
  } else if (local.goalsTasks) {
    mergedGoalsTasks = local.goalsTasks
    if (!remote.goalsTasks) changedRemote = true
  }

  let mergedReminders: RemindersStore | undefined
  if (local.reminders && remote.reminders) {
    const map = new Map(local.reminders.reminders.map((r) => [r.id, r]))
    for (const rRem of remote.reminders.reminders) {
      const cur = map.get(rRem.id)
      if (!cur) {
        map.set(rRem.id, rRem)
        changedLocal = true
      } else if (parseIsoMs(rRem.updatedAt) > parseIsoMs(cur.updatedAt)) {
        map.set(rRem.id, rRem)
        changedLocal = true
      } else if (parseIsoMs(cur.updatedAt) > parseIsoMs(rRem.updatedAt)) {
        changedRemote = true
      }
    }
    if (local.reminders.reminders.some((l) => !remote.reminders!.reminders.some((r) => r.id === l.id))) {
      changedRemote = true
    }

    const catMap = new Map(local.reminders.categories.map((c) => [c.id, c]))
    for (const rc of remote.reminders.categories ?? []) {
      if (!catMap.has(rc.id)) {
        catMap.set(rc.id, rc)
        changedLocal = true
      }
    }

    const sndMap = new Map((local.reminders.customSounds ?? []).map((s) => [s.id, s]))
    for (const rs of remote.reminders.customSounds ?? []) {
      if (!sndMap.has(rs.id)) {
        sndMap.set(rs.id, rs)
        changedLocal = true
      }
    }

    const useRemoteRemCfg =
      parseIsoMs(remote.remindersUpdatedAt) > parseIsoMs(local.remindersUpdatedAt)
    if (useRemoteRemCfg) changedLocal = true

    mergedReminders = {
      reminders: [...map.values()],
      categories: [...catMap.values()],
      customSounds: [...sndMap.values()],
      filterPresets: useRemoteRemCfg
        ? (remote.reminders.filterPresets ?? [])
        : (local.reminders.filterPresets ?? []),
      settings: useRemoteRemCfg
        ? remote.reminders.settings
        : local.reminders.settings,
      gamification: {
        xp: Math.max(
          local.reminders.gamification?.xp ?? 0,
          remote.reminders.gamification?.xp ?? 0,
        ),
        currentOnTimeStreak: Math.max(
          local.reminders.gamification?.currentOnTimeStreak ?? 0,
          remote.reminders.gamification?.currentOnTimeStreak ?? 0,
        ),
        bestOnTimeStreak: Math.max(
          local.reminders.gamification?.bestOnTimeStreak ?? 0,
          remote.reminders.gamification?.bestOnTimeStreak ?? 0,
        ),
        earnedBadgeIds: [
          ...new Set([
            ...(local.reminders.gamification?.earnedBadgeIds ?? []),
            ...(remote.reminders.gamification?.earnedBadgeIds ?? []),
          ]),
        ],
        lastCompletedDateKey:
          (local.reminders.gamification?.lastCompletedDateKey ?? '') >=
          (remote.reminders.gamification?.lastCompletedDateKey ?? '')
            ? local.reminders.gamification?.lastCompletedDateKey
            : remote.reminders.gamification?.lastCompletedDateKey,
      },
      updatedAt: new Date().toISOString(),
    }
  } else if (remote.reminders && !local.reminders) {
    mergedReminders = remote.reminders
    changedLocal = true
  } else if (local.reminders) {
    mergedReminders = local.reminders
    if (!remote.reminders) changedRemote = true
  }

  const merged: SyncBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    isSample: Boolean(local.isSample && remote.isSample),
    settings: useRemoteSettings ? remote.settings : local.settings,
    settingsUpdatedAt: useRemoteSettings
      ? remote.settingsUpdatedAt
      : local.settingsUpdatedAt,
    months: mergedMonths,
    visionImages: mergedImages,
    notes: mergedNotes,
    timer: mergedTimer,
    goalsTasks: mergedGoalsTasks,
    reminders: mergedReminders,
    notesUpdatedAt:
      parseIsoMs(remote.notesUpdatedAt) > parseIsoMs(local.notesUpdatedAt)
        ? remote.notesUpdatedAt
        : local.notesUpdatedAt,
    timerUpdatedAt:
      parseIsoMs(remote.timerUpdatedAt) > parseIsoMs(local.timerUpdatedAt)
        ? remote.timerUpdatedAt
        : local.timerUpdatedAt,
    goalsTasksUpdatedAt:
      parseIsoMs(remote.goalsTasksUpdatedAt) > parseIsoMs(local.goalsTasksUpdatedAt)
        ? remote.goalsTasksUpdatedAt
        : local.goalsTasksUpdatedAt,
    remindersUpdatedAt:
      parseIsoMs(remote.remindersUpdatedAt) > parseIsoMs(local.remindersUpdatedAt)
        ? remote.remindersUpdatedAt
        : local.remindersUpdatedAt,
    deviceName: local.deviceName,
  }

  return { merged, changedLocal, changedRemote }
}
