import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import type { GoalsTasksStore, GoalItem, TaskItem } from '../../types/goalsTasks'
import type { AppSettings, CellStatus, DailyHabit, MonthData } from '../../types/habit'
import type { Notebook, NotePage, NotesStore } from '../../types/notes'
import type { ReminderItem, RemindersStore } from '../../types/reminders'
import type { FocusSessionRecord, TimerStore } from '../../types/timer'
import { createBlankMonthData, DEFAULT_SETTINGS } from '../../utils/sampleData'
import { loadAllMonths, loadSettings } from '../../utils/storage'
import { getDeviceId } from './deviceId'
import { getFirestoreInstance } from './firebaseApp'
import { MAX_VISION_IMAGE_CHARS } from './imageUtils'
import {
  FIRESTORE_COLLECTIONS,
  type FocusPlaylist,
  type GoalDoc,
  type HabitDoc,
  type HabitLogDayDoc,
  type HabitMonthMetaDoc,
  type MigrationInspectResult,
  type NotebookDoc,
  type PageDoc,
  type PlaylistDoc,
  type PlaylistsStore,
  type ReminderDoc,
  type SettingsDoc,
  type SyncStateInfo,
  type TaskDoc,
  type TimerSessionDoc,
} from './types'

export interface LocalAppSnapshot {
  settings: AppSettings
  settingsUpdatedAt: string
  months: Record<string, MonthData>
  notes: NotesStore
  timer: TimerStore
  goalsTasks: GoalsTasksStore
  reminders: RemindersStore
  playlists: PlaylistsStore
  visionImages: Record<string, string>
}

export interface RemoteAppliedPatch {
  settings?: AppSettings
  months?: Record<string, MonthData>
  notes?: NotesStore
  timer?: TimerStore
  goalsTasks?: GoalsTasksStore
  reminders?: RemindersStore
  playlists?: PlaylistsStore
  visionImages?: Record<string, string>
  conflictNoteTitle?: string
}

const PRE_CLOUD_BACKUP_KEY = 'mugen_pre_cloud_backup_v1'
const NOTE_DEBOUNCE_MS = 2500
const BATCH_CHUNK_LIMIT = 380

function stableHash(value: unknown): string {
  try {
    return JSON.stringify(value)
  } catch {
    return String(Date.now())
  }
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : ''
  const msg = 'message' in err ? String((err as { message?: unknown }).message || '') : ''
  return (
    code === 'resource-exhausted' ||
    /quota|resource-exhausted|too many requests/i.test(msg)
  )
}

function omitTimestampsForHash(obj: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'updatedAt' || k === 'createdAt' || k === 'deviceId') continue
    clone[k] = v
  }
  return clone
}

/** Ensures Firestore never fails on explicit `undefined` values. */
function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((v) => stripUndefined(v)) as unknown as T
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v)
      }
    }
    return out as T
  }
  return input
}

class FirestoreSyncEngine {
  private activeUid: string | null = null
  private unsubs: Unsubscribe[] = []
  private pushTimer: ReturnType<typeof setTimeout> | null = null
  private pendingSnapshot: LocalAppSnapshot | null = null
  private lastKnownSnapshot: LocalAppSnapshot | null = null
  private lastSyncedHashes = new Map<string, string>()
  private lastSyncedUpdatedAt = new Map<string, string>()
  private listeners = new Set<(info: SyncStateInfo) => void>()
  private patchHandler: ((patch: RemoteAppliedPatch) => void) | null = null
  private quotaTripped = false
  private onlineListenerAttached = false

  private state: SyncStateInfo = {
    status: 'guest',
    lastSyncedAt: null,
    pendingWrites: 0,
    reads: 0,
    writes: 0,
  }

  private emitState(partial?: Partial<SyncStateInfo>) {
    if (partial) {
      this.state = { ...this.state, ...partial }
    }
    for (const cb of this.listeners) {
      cb(this.state)
    }
  }

  getState(): SyncStateInfo {
    return this.state
  }

  subscribeState(cb: (info: SyncStateInfo) => void): () => void {
    this.listeners.add(cb)
    cb(this.state)
    return () => {
      this.listeners.delete(cb)
    }
  }

  setGuestStatus(message?: string) {
    this.stop()
    this.emitState({
      status: 'guest',
      pendingWrites: 0,
      message,
    })
  }

  private attachNetworkListener() {
    if (this.onlineListenerAttached || typeof window === 'undefined') return
    this.onlineListenerAttached = true
    window.addEventListener('online', () => {
      if (this.activeUid && !this.quotaTripped) {
        this.emitState({ status: 'syncing', message: undefined })
        if (this.pendingSnapshot) {
          void this.flushPush(this.pendingSnapshot)
        }
      }
    })
    window.addEventListener('offline', () => {
      if (this.activeUid) {
        this.emitState({
          status: 'offline',
          message: 'Offline mode — changes are cached locally and will sync automatically.',
        })
      }
    })
  }

  /** Creates a local safety backup in localStorage before cloud merge/upload. */
  savePreCloudBackup(snapshot: LocalAppSnapshot): void {
    try {
      const compactVision: Record<string, string> = {}
      for (const [k, v] of Object.entries(snapshot.visionImages)) {
        if (v.length < MAX_VISION_IMAGE_CHARS) compactVision[k] = v
      }
      localStorage.setItem(
        PRE_CLOUD_BACKUP_KEY,
        JSON.stringify({
          savedAt: new Date().toISOString(),
          snapshot: { ...snapshot, visionImages: compactVision },
        }),
      )
    } catch {
      // Best-effort backup
    }
  }

  /** Checks counts of local vs cloud documents before merging on first sign-in. */
  async inspectCloudVsLocal(
    uid: string,
    local: LocalAppSnapshot,
  ): Promise<MigrationInspectResult> {
    const db = getFirestoreInstance()
    if (!db) {
      throw new Error('Firestore not initialized.')
    }

    const activeHabitsLocal = Object.values(local.months).reduce(
      (sum, m) => sum + m.dailyHabits.filter((h) => h.name.trim().length > 0).length,
      0,
    )
    const localCounts = {
      habits: activeHabitsLocal,
      notebooks: local.notes.notebooks.filter((n) => !n.deletedAt).length,
      pages: local.notes.pages.filter((p) => !p.deletedAt).length,
      tasks: local.goalsTasks.tasks.filter((t) => !t.deletedAt).length,
      goals: local.goalsTasks.goals.filter((g) => !g.deletedAt).length,
      timerSessions: local.timer.sessions.length,
      reminders: local.reminders.reminders.filter((r) => !r.deletedAt).length,
      playlists: local.playlists.playlists.filter((p) => !p.deletedAt).length,
    }

    const countCol = async (colName: string): Promise<number> => {
      const snap = await getDocs(query(collection(db, 'users', uid, colName), limit(50)))
      this.emitState({ reads: this.state.reads + Math.max(1, snap.size) })
      return snap.docs.filter((d) => !d.data().deleted).length
    }

    const [habits, notebooks, pages, tasks, goals, timerSessions, reminders, playlists] =
      await Promise.all([
        countCol(FIRESTORE_COLLECTIONS.habits),
        countCol(FIRESTORE_COLLECTIONS.notebooks),
        countCol(FIRESTORE_COLLECTIONS.pages),
        countCol(FIRESTORE_COLLECTIONS.tasks),
        countCol(FIRESTORE_COLLECTIONS.goals),
        countCol(FIRESTORE_COLLECTIONS.timerSessions),
        countCol(FIRESTORE_COLLECTIONS.reminders),
        countCol(FIRESTORE_COLLECTIONS.playlists),
      ])

    const cloudCounts = {
      habits,
      notebooks,
      pages,
      tasks,
      goals,
      timerSessions,
      reminders,
      playlists,
    }

    const hasLocalData = Object.values(localCounts).some((c) => c > 0)
    const hasCloudData = Object.values(cloudCounts).some((c) => c > 0)

    return { hasLocalData, hasCloudData, localCounts, cloudCounts }
  }

  /**
   * Starts real-time onSnapshot listeners across all 10 collections under users/{uid}/.
   */
  start(
    uid: string,
    initialLocal: LocalAppSnapshot,
    onRemotePatch: (patch: RemoteAppliedPatch) => void,
    options: { skipInitialPush?: boolean } = {},
  ): void {
    this.stop()
    this.activeUid = uid
    this.lastKnownSnapshot = initialLocal
    this.patchHandler = onRemotePatch
    this.quotaTripped = false
    this.attachNetworkListener()

    const db = getFirestoreInstance()
    if (!db) {
      this.emitState({ status: 'offline', message: 'Firebase config not set.' })
      return
    }

    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    this.emitState({
      status: offline ? 'offline' : 'syncing',
      message: offline ? 'Offline mode — queued locally' : undefined,
    })

    const myDeviceId = getDeviceId()

    const handleSnapError = (err: unknown) => {
      if (isQuotaExceededError(err)) {
        this.quotaTripped = true
        this.emitState({
          status: 'quota_exceeded',
          message:
            'Free Spark plan daily quota reached — working offline until quota resets.',
        })
        return
      }
      this.emitState({
        status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error',
        message: err instanceof Error ? err.message : 'Sync listener error',
      })
    }

    const listenCol = <T extends DocumentData>(
      _colName: string,
      q: ReturnType<typeof query> | ReturnType<typeof collection>,
      applyDocs: (docs: Array<{ id: string; data: T }>, fromCache: boolean) => void,
    ) => {
      const unsub = onSnapshot(
        q,
        { includeMetadataChanges: false },
        (snap) => {
          const fromCache = snap.metadata.fromCache
          const changedNonLocal = snap.docChanges().filter((c) => {
            const d = c.doc.data() as { deviceId?: string }
            return d?.deviceId !== myDeviceId || snap.docChanges().length > 0
          })
          if (!fromCache && snap.docChanges().length > 0) {
            this.emitState({ reads: this.state.reads + snap.docChanges().length })
          }
          if (changedNonLocal.length > 0) {
            const items = snap.docs.map((d) => ({
              id: d.id,
              data: d.data() as T,
            }))
            applyDocs(items, fromCache)
          }
          if (!this.quotaTripped) {
            this.emitState({
              status: fromCache && navigator.onLine === false ? 'offline' : 'synced',
              lastSyncedAt: new Date().toISOString(),
              message: undefined,
            })
          }
        },
        handleSnapError,
      )
      this.unsubs.push(unsub)
    }

    // 1. Habits
    listenCol<HabitDoc>(
      FIRESTORE_COLLECTIONS.habits,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.habits),
      (docs) => this.applyRemoteHabits(docs),
    )

    // 2. Habit Logs (per-day combined docs + month metas)
    listenCol<HabitLogDayDoc | HabitMonthMetaDoc>(
      FIRESTORE_COLLECTIONS.habitLogs,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.habitLogs),
      (docs) => this.applyRemoteHabitLogs(docs),
    )

    // 3. Notebooks
    listenCol<NotebookDoc>(
      FIRESTORE_COLLECTIONS.notebooks,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.notebooks),
      (docs) => this.applyRemoteNotebooks(docs),
    )

    // 4. Pages (with offline conflict-copy protection)
    listenCol<PageDoc>(
      FIRESTORE_COLLECTIONS.pages,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.pages),
      (docs) => this.applyRemotePages(docs),
    )

    // 5. Tasks
    listenCol<TaskDoc>(
      FIRESTORE_COLLECTIONS.tasks,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.tasks),
      (docs) => this.applyRemoteTasks(docs),
    )

    // 6. Goals
    listenCol<GoalDoc>(
      FIRESTORE_COLLECTIONS.goals,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.goals),
      (docs) => this.applyRemoteGoals(docs),
    )

    // 7. Timer Sessions (paginated latest 150 to stay light on free reads)
    listenCol<TimerSessionDoc>(
      FIRESTORE_COLLECTIONS.timerSessions,
      query(
        collection(db, 'users', uid, FIRESTORE_COLLECTIONS.timerSessions),
        orderBy('updatedAt', 'desc'),
        limit(150),
      ),
      (docs) => this.applyRemoteTimerSessions(docs),
    )

    // 8. Reminders
    listenCol<ReminderDoc>(
      FIRESTORE_COLLECTIONS.reminders,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.reminders),
      (docs) => this.applyRemoteReminders(docs),
    )

    // 9. Playlists
    listenCol<PlaylistDoc>(
      FIRESTORE_COLLECTIONS.playlists,
      collection(db, 'users', uid, FIRESTORE_COLLECTIONS.playlists),
      (docs) => this.applyRemotePlaylists(docs),
    )

    // 10. Settings (single doc users/{uid}/settings/app)
    const settingsUnsub = onSnapshot(
      doc(db, 'users', uid, FIRESTORE_COLLECTIONS.settings, 'app'),
      (snap) => {
        if (!snap.metadata.fromCache) {
          this.emitState({ reads: this.state.reads + 1 })
        }
        if (snap.exists()) {
          this.applyRemoteSettings(snap.data() as SettingsDoc)
        }
        if (!this.quotaTripped) {
          this.emitState({
            status: snap.metadata.fromCache && navigator.onLine === false ? 'offline' : 'synced',
            lastSyncedAt: new Date().toISOString(),
          })
        }
      },
      handleSnapError,
    )
    this.unsubs.push(settingsUnsub)

    if (!options.skipInitialPush) {
      void this.flushPush(initialLocal)
    }
  }

  stop(): void {
    for (const unsub of this.unsubs) {
      try {
        unsub()
      } catch {
        // ignore
      }
    }
    this.unsubs = []
    if (this.pushTimer) {
      clearTimeout(this.pushTimer)
      this.pushTimer = null
    }
    this.activeUid = null
    this.pendingSnapshot = null
    this.patchHandler = null
    this.lastSyncedHashes.clear()
    this.lastSyncedUpdatedAt.clear()
  }

  /** Pagination helper for older focus timer history beyond latest 150. */
  async loadOlderTimerSessions(
    uid: string,
    oldestKnownUpdatedAt: string,
    pageSize = 50,
  ): Promise<FocusSessionRecord[]> {
    const db = getFirestoreInstance()
    if (!db || this.quotaTripped) return []
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, FIRESTORE_COLLECTIONS.timerSessions),
        orderBy('updatedAt', 'desc'),
        startAfter(oldestKnownUpdatedAt),
        limit(pageSize),
      ),
    )
    this.emitState({ reads: this.state.reads + Math.max(1, snap.size) })
    return snap.docs
      .map((d) => d.data() as TimerSessionDoc)
      .filter((d) => !d.deleted && d.session)
      .map((d) => d.session)
  }

  /** Schedules a debounced incremental Firestore batch push (default 2.5s). */
  schedulePush(snapshot: LocalAppSnapshot, immediate = false): void {
    this.lastKnownSnapshot = snapshot
    if (!this.activeUid || this.quotaTripped) return
    this.pendingSnapshot = snapshot
    this.emitState({
      status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing',
      pendingWrites: this.state.pendingWrites + 1,
    })
    if (this.pushTimer) {
      clearTimeout(this.pushTimer)
      this.pushTimer = null
    }
    if (immediate) {
      void this.flushPush(snapshot)
      return
    }
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null
      if (this.pendingSnapshot) {
        const snap = this.pendingSnapshot
        this.pendingSnapshot = null
        void this.flushPush(snap)
      }
    }, NOTE_DEBOUNCE_MS)
  }

  async flushPush(snapshot: LocalAppSnapshot): Promise<void> {
    const uid = this.activeUid
    const db = getFirestoreInstance()
    if (!uid || !db || this.quotaTripped) return

    const ops: Array<{
      col: string
      docId: string
      payload: SyncOpPayload
      contentHash: string
      updatedAt: string
    }> = []

    const myDeviceId = getDeviceId()
    const nowIso = new Date().toISOString()

    const queueIfChanged = (
      col: string,
      docId: string,
      docData: Record<string, unknown>,
      updatedAt: string,
    ) => {
      const key = `${col}/${docId}`
      const contentHash = stableHash(omitTimestampsForHash(docData))
      const prevHash = this.lastSyncedHashes.get(key)
      if (prevHash === contentHash) return
      ops.push({
        col,
        docId,
        payload: stripUndefined({
          ...docData,
          id: docId,
          deviceId: myDeviceId,
        }),
        contentHash,
        updatedAt,
      })
    }

    // 1. Habits + 2. Per-day HabitLogs + Month Meta
    for (const [monthKey, month] of Object.entries(snapshot.months)) {
      const mUpdated = month.updatedAt || nowIso
      month.dailyHabits.forEach((h, idx) => {
        if (!h.name.trim() && Object.keys(month.entries[h.id] ?? {}).length === 0) return
        const docId = `${monthKey}__${h.id}`
        const habitDoc: HabitDoc = {
          id: docId,
          monthKey,
          name: h.name,
          emoji: h.emoji,
          goal: h.goal,
          color: h.color,
          habitType: h.habitType,
          archived: Boolean(h.archived),
          order: idx,
          createdAt: mUpdated,
          updatedAt: mUpdated,
          deleted: false,
          deviceId: myDeviceId,
        }
        queueIfChanged(FIRESTORE_COLLECTIONS.habits, docId, habitDoc as unknown as Record<string, unknown>, mUpdated)
      })

      // Combine small daily ticks + dayMeta into per-day documents (YYYY-MM-DD)
      const activeDays = new Set<number>()
      for (const habitEntries of Object.values(month.entries)) {
        for (const [dayStr, st] of Object.entries(habitEntries)) {
          if (st !== 'empty') activeDays.add(Number(dayStr))
        }
      }
      for (const [dayStr, dm] of Object.entries(month.dayMeta)) {
        if (dm && (dm.mood || dm.weather || dm.sleep != null || dm.note || dm.gratitude)) {
          activeDays.add(Number(dayStr))
        }
      }
      // Also include any day in this month previously synced to cloud so unchecking all habits syncs
      for (const k of this.lastSyncedHashes.keys()) {
        if (k.startsWith(`${FIRESTORE_COLLECTIONS.habitLogs}/${monthKey}-`)) {
          const dayPart = Number(k.slice(`${FIRESTORE_COLLECTIONS.habitLogs}/${monthKey}-`.length))
          if (Number.isFinite(dayPart) && dayPart >= 1 && dayPart <= 31) {
            activeDays.add(dayPart)
          }
        }
      }
      for (const day of activeDays) {
        const dayStr = String(day).padStart(2, '0')
        const dateKey = `${monthKey}-${dayStr}`
        const dayEntries: Record<string, CellStatus> = {}
        for (const [hid, row] of Object.entries(month.entries)) {
          const val = row[day]
          if (val && val !== 'empty') dayEntries[hid] = val
        }
        const dayLog: HabitLogDayDoc = {
          id: dateKey,
          kind: 'day',
          dateKey,
          monthKey,
          entries: dayEntries,
          dayMeta: month.dayMeta[day] ?? {},
          createdAt: mUpdated,
          updatedAt: mUpdated,
          deleted: false,
          deviceId: myDeviceId,
        }
        queueIfChanged(
          FIRESTORE_COLLECTIONS.habitLogs,
          dateKey,
          dayLog as unknown as Record<string, unknown>,
          mUpdated,
        )
      }

      const monthMetaId = `${monthKey}__meta`
      const monthMeta: HabitMonthMetaDoc = {
        id: monthMetaId,
        kind: 'monthMeta',
        monthKey,
        weeklyColumns: month.weeklyColumns,
        monthlyGoals: month.monthlyGoals,
        moodReflectionNotes: month.moodReflectionNotes,
        insights: month.insights,
        monthlyLearningNotes: month.monthlyLearningNotes,
        defaultGoalInput: month.defaultGoalInput,
        visionImageId: month.visionImageId ?? null,
        createdAt: mUpdated,
        updatedAt: mUpdated,
        deleted: false,
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.habitLogs,
        monthMetaId,
        monthMeta as unknown as Record<string, unknown>,
        mUpdated,
      )
    }

    // 3. Notebooks
    for (const nb of snapshot.notes.notebooks) {
      const nbSections = snapshot.notes.sections.filter((s) => s.notebookId === nb.id)
      const docData: NotebookDoc = {
        id: nb.id,
        title: nb.title,
        emoji: nb.emoji,
        color: nb.color,
        coverStyle: nb.coverStyle,
        order: nb.order,
        archived: nb.archived,
        sections: nbSections,
        createdAt: nb.createdAt,
        updatedAt: nb.updatedAt,
        deleted: Boolean(nb.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.notebooks,
        nb.id,
        docData as unknown as Record<string, unknown>,
        nb.updatedAt,
      )
    }

    // 4. Pages (blocks capped safely for 1 MiB limit)
    for (const pg of snapshot.notes.pages) {
      const safeBlocks = pg.blocks.map((b) =>
        b.mediaDataUrl && b.mediaDataUrl.length > MAX_VISION_IMAGE_CHARS * 2
          ? { ...b, mediaDataUrl: undefined, caption: `${b.caption ? `${b.caption} ` : ''}(omitted >700KB image)` }
          : b,
      )
      const docData: PageDoc = {
        id: pg.id,
        notebookId: pg.notebookId,
        sectionId: pg.sectionId ?? null,
        title: pg.title,
        emoji: pg.emoji || '📝',
        coverColor: pg.coverColor || '#FBE4EC',
        backgroundStyle: pg.backgroundStyle,
        tags: pg.tags,
        pinned: Boolean(pg.pinned),
        archived: Boolean(pg.archived),
        order: pg.order,
        blocks: safeBlocks,
        createdAt: pg.createdAt,
        updatedAt: pg.updatedAt,
        deleted: Boolean(pg.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.pages,
        pg.id,
        docData as unknown as Record<string, unknown>,
        pg.updatedAt,
      )
    }

    // 5. Tasks
    for (const t of snapshot.goalsTasks.tasks) {
      const docData: TaskDoc = {
        ...t,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        deleted: Boolean(t.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.tasks,
        t.id,
        docData as unknown as Record<string, unknown>,
        t.updatedAt,
      )
    }

    // 6. Goals
    for (const g of snapshot.goalsTasks.goals) {
      const docData: GoalDoc = {
        ...g,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
        deleted: Boolean(g.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.goals,
        g.id,
        docData as unknown as Record<string, unknown>,
        g.updatedAt,
      )
    }

    // 7. Timer Sessions (completed sessions only; running timer NEVER pushed per second)
    for (const s of snapshot.timer.sessions) {
      const docData: TimerSessionDoc = {
        id: s.id,
        session: s,
        createdAt: s.startedAtIso,
        updatedAt: s.endedAtIso,
        deleted: false,
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.timerSessions,
        s.id,
        docData as unknown as Record<string, unknown>,
        s.endedAtIso,
      )
    }

    // 8. Reminders
    for (const r of snapshot.reminders.reminders) {
      const docData: ReminderDoc = {
        ...r,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        deleted: Boolean(r.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.reminders,
        r.id,
        docData as unknown as Record<string, unknown>,
        r.updatedAt,
      )
    }

    // 9. Playlists
    for (const pl of snapshot.playlists.playlists) {
      const docData: PlaylistDoc = {
        id: pl.id,
        name: pl.name,
        emoji: pl.emoji,
        color: pl.color,
        description: pl.description,
        tracks: pl.tracks,
        createdAt: pl.createdAt,
        updatedAt: pl.updatedAt,
        deleted: Boolean(pl.deletedAt),
        deviceId: myDeviceId,
      }
      queueIfChanged(
        FIRESTORE_COLLECTIONS.playlists,
        pl.id,
        docData as unknown as Record<string, unknown>,
        pl.updatedAt,
      )
    }

    // 10. Settings (users/{uid}/settings/app)
    const compactVision: Record<string, string> = {}
    for (const [k, v] of Object.entries(snapshot.visionImages)) {
      if (v.length <= MAX_VISION_IMAGE_CHARS) {
        compactVision[k] = v
      }
    }
    const settingsDoc: SettingsDoc = {
      id: 'app',
      appSettings: snapshot.settings,
      timerSettings: snapshot.timer.settings,
      timerCategories: snapshot.timer.categories,
      goalsTasksSettings: snapshot.goalsTasks.settings,
      goalsTasksCategories: snapshot.goalsTasks.categories,
      kanbanColumns: snapshot.goalsTasks.kanbanColumns,
      filterPresets: snapshot.goalsTasks.filterPresets,
      dayPlans: snapshot.goalsTasks.dayPlans,
      goalsTasksGamification: snapshot.goalsTasks.gamification,
      remindersSettings: snapshot.reminders.settings,
      remindersCategories: snapshot.reminders.categories,
      soundMix: snapshot.timer.settings.ambientSound,
      visionImages: compactVision,
      createdAt: snapshot.settingsUpdatedAt || nowIso,
      updatedAt: snapshot.settingsUpdatedAt || nowIso,
      deleted: false,
      deviceId: myDeviceId,
    }
    queueIfChanged(
      FIRESTORE_COLLECTIONS.settings,
      'app',
      settingsDoc as unknown as Record<string, unknown>,
      settingsDoc.updatedAt,
    )

    if (ops.length === 0) {
      this.emitState({
        status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced',
        pendingWrites: 0,
      })
      return
    }

    try {
      for (let i = 0; i < ops.length; i += BATCH_CHUNK_LIMIT) {
        const chunk = ops.slice(i, i + BATCH_CHUNK_LIMIT)
        const batch = writeBatch(db)
        for (const op of chunk) {
          const ref = doc(db, 'users', uid, op.col, op.docId)
          batch.set(ref, op.payload, { merge: true })
        }
        await batch.commit()
        for (const op of chunk) {
          const key = `${op.col}/${op.docId}`
          this.lastSyncedHashes.set(key, op.contentHash)
          this.lastSyncedUpdatedAt.set(key, op.updatedAt)
        }
        this.emitState({ writes: this.state.writes + chunk.length })
      }
      this.emitState({
        status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced',
        lastSyncedAt: new Date().toISOString(),
        pendingWrites: 0,
        message: undefined,
      })
    } catch (err) {
      if (isQuotaExceededError(err)) {
        this.quotaTripped = true
        this.emitState({
          status: 'quota_exceeded',
          pendingWrites: 0,
          message:
            'Daily free Firebase quota reached — your edits stay saved offline on this device.',
        })
        return
      }
      this.emitState({
        status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error',
        pendingWrites: ops.length,
        message: err instanceof Error ? err.message : 'Sync write paused offline.',
      })
    }
  }

  private getLatestMonths(): Record<string, MonthData> {
    if (this.lastKnownSnapshot?.months && Object.keys(this.lastKnownSnapshot.months).length > 0) {
      return { ...this.lastKnownSnapshot.months }
    }
    return loadAllMonths()
  }

  private applyRemoteHabits(docs: Array<{ id: string; data: HabitDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const nextMonths = this.getLatestMonths()
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.habits}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)
      if (!data.monthKey) continue
      const existingMonth = nextMonths[data.monthKey] ?? createBlankMonthData(data.monthKey)
      if (existingMonth.updatedAt && existingMonth.updatedAt > data.updatedAt) {
        continue
      }

      const rawHabitId = id.startsWith(`${data.monthKey}__`)
        ? id.slice(`${data.monthKey}__`.length)
        : id
      const habitsCopy = [...existingMonth.dailyHabits]
      const idx = habitsCopy.findIndex((h) => h.id === rawHabitId)

      let monthChanged = false
      if (data.deleted) {
        if (idx >= 0) {
          habitsCopy.splice(idx, 1)
          monthChanged = true
        }
      } else {
        const nextHabit: DailyHabit = {
          id: rawHabitId,
          name: data.name,
          emoji: data.emoji,
          goal: data.goal,
          color: data.color,
          habitType: data.habitType,
          archived: data.archived,
        }
        if (idx === -1) {
          habitsCopy.push(nextHabit)
          monthChanged = true
        } else if (stableHash(habitsCopy[idx]) !== stableHash(nextHabit)) {
          habitsCopy[idx] = nextHabit
          monthChanged = true
        }
      }
      if (monthChanged) {
        changed = true
        nextMonths[data.monthKey] = {
          ...existingMonth,
          dailyHabits: habitsCopy,
          updatedAt: data.updatedAt > (existingMonth.updatedAt || '') ? data.updatedAt : existingMonth.updatedAt,
        }
      }
    }

    if (changed) {
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, months: nextMonths }
      this.patchHandler({ months: nextMonths })
    }
  }

  private applyRemoteHabitLogs(docs: Array<{ id: string; data: HabitLogDayDoc | HabitMonthMetaDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const nextMonths = this.getLatestMonths()
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.habitLogs}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)
      if (!data.monthKey || data.deleted) continue
      const month = nextMonths[data.monthKey] ?? createBlankMonthData(data.monthKey)
      if (month.updatedAt && month.updatedAt > data.updatedAt) {
        continue
      }

      if (data.kind === 'day') {
        const dayNum = Number(data.dateKey.split('-')[2])
        if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) continue
        const nextEntries = { ...month.entries }
        let dayChanged = false
        for (const [hid, status] of Object.entries(data.entries ?? {})) {
          const row = { ...(nextEntries[hid] ?? {}) }
          if (row[dayNum] !== status) {
            row[dayNum] = status
            nextEntries[hid] = row
            dayChanged = true
          }
        }
        // Clear any local habit entry on this day that was unchecked on another device
        for (const hid of Object.keys(nextEntries)) {
          if (!data.entries?.[hid] && nextEntries[hid]?.[dayNum] && nextEntries[hid][dayNum] !== 'empty') {
            const row = { ...nextEntries[hid] }
            row[dayNum] = 'empty'
            nextEntries[hid] = row
            dayChanged = true
          }
        }
        const nextDayMeta = { ...month.dayMeta }
        if (stableHash(nextDayMeta[dayNum] ?? {}) !== stableHash(data.dayMeta ?? {})) {
          nextDayMeta[dayNum] = data.dayMeta
          dayChanged = true
        }
        if (dayChanged) {
          changed = true
          nextMonths[data.monthKey] = {
            ...month,
            entries: nextEntries,
            dayMeta: nextDayMeta,
            updatedAt: data.updatedAt,
          }
        }
      } else if (data.kind === 'monthMeta') {
        const updatedMonth: MonthData = {
          ...month,
          weeklyColumns: data.weeklyColumns ?? month.weeklyColumns,
          monthlyGoals: data.monthlyGoals ?? month.monthlyGoals,
          moodReflectionNotes: data.moodReflectionNotes ?? month.moodReflectionNotes,
          insights: data.insights ?? month.insights,
          monthlyLearningNotes: data.monthlyLearningNotes ?? month.monthlyLearningNotes,
          defaultGoalInput: data.defaultGoalInput ?? month.defaultGoalInput,
          visionImageId: data.visionImageId ?? month.visionImageId,
          updatedAt: data.updatedAt,
        }
        if (stableHash(month) !== stableHash(updatedMonth)) {
          nextMonths[data.monthKey] = updatedMonth
          changed = true
        }
      }
    }

    if (changed) {
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, months: nextMonths }
      this.patchHandler({ months: nextMonths })
    }
  }

  private applyRemoteNotebooks(docs: Array<{ id: string; data: NotebookDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.notes
    const nbMap = new Map(cur.notebooks.map((n) => [n.id, n]))
    const secMap = new Map(cur.sections.map((s) => [s.id, s]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.notebooks}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = nbMap.get(id)
      if (existing && existing.updatedAt >= data.updatedAt) continue

      const nextNb: Notebook = {
        id,
        title: data.title,
        emoji: data.emoji,
        color: data.color,
        coverStyle: data.coverStyle,
        order: data.order,
        archived: data.archived,
        deletedAt: data.deleted ? data.updatedAt : null,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      }
      nbMap.set(id, nextNb)
      for (const sec of data.sections ?? []) {
        const prevSec = secMap.get(sec.id)
        if (!prevSec || prevSec.updatedAt < sec.updatedAt) {
          secMap.set(sec.id, sec)
        }
      }
      changed = true
    }

    if (changed) {
      const nextNotes: NotesStore = {
        ...cur,
        notebooks: Array.from(nbMap.values()),
        sections: Array.from(secMap.values()),
      }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, notes: nextNotes }
      this.patchHandler({ notes: nextNotes })
    }
  }

  private applyRemotePages(docs: Array<{ id: string; data: PageDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.notes
    const pgMap = new Map(cur.pages.map((p) => [p.id, p]))
    let changed = false
    let conflictNoteTitle: string | undefined

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.pages}/${id}`
      const remoteHash = stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>))
      const prevKnownAt = this.lastSyncedUpdatedAt.get(key)
      const prevHash = this.lastSyncedHashes.get(key)

      this.lastSyncedHashes.set(key, remoteHash)
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = pgMap.get(id)
      if (!existing) {
        pgMap.set(id, {
          id,
          notebookId: data.notebookId,
          sectionId: data.sectionId ?? null,
          title: data.title,
          emoji: data.emoji || '📝',
          coverColor: data.coverColor || '#FBE4EC',
          backgroundStyle: data.backgroundStyle,
          tags: data.tags ?? [],
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          order: data.order ?? 0,
          blocks: data.blocks ?? [],
          deletedAt: data.deleted ? data.updatedAt : null,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        })
        changed = true
        continue
      }

      if (prevHash === remoteHash || existing.updatedAt === data.updatedAt) {
        continue
      }

      // Check for concurrent offline edit conflict on text-heavy note pages
      const localEditedSinceSync = prevKnownAt && existing.updatedAt > prevKnownAt
      const contentDiffers =
        stableHash(existing.blocks) !== stableHash(data.blocks ?? []) ||
        existing.title !== data.title

      if (localEditedSinceSync && contentDiffers && !data.deleted && !existing.deletedAt) {
        const conflictId = `${id}-conflict-${Date.now().toString(36)}`
        const losingIsLocal = data.updatedAt >= existing.updatedAt
        const losingPage = losingIsLocal ? existing : data
        const conflictCopy: NotePage = {
          id: conflictId,
          notebookId: losingPage.notebookId,
          sectionId: losingPage.sectionId ?? null,
          title: `${losingPage.title} (Conflict copy ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
          emoji: losingPage.emoji || '📝',
          coverColor: losingPage.coverColor || '#FBE4EC',
          backgroundStyle: losingPage.backgroundStyle,
          tags: [...(losingPage.tags ?? []), 'conflict-copy'],
          pinned: false,
          archived: false,
          order: (existing.order ?? 0) + 1,
          blocks: losingPage.blocks ?? [],
          deletedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        pgMap.set(conflictId, conflictCopy)
        conflictNoteTitle = existing.title
      }

      // Keep newer timestamp via LWW
      if (data.updatedAt > existing.updatedAt) {
        pgMap.set(id, {
          id,
          notebookId: data.notebookId,
          sectionId: data.sectionId ?? null,
          title: data.title,
          emoji: data.emoji || '📝',
          coverColor: data.coverColor || '#FBE4EC',
          backgroundStyle: data.backgroundStyle,
          tags: data.tags ?? [],
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          order: data.order ?? 0,
          blocks: data.blocks ?? [],
          deletedAt: data.deleted ? data.updatedAt : null,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        })
        changed = true
      } else if (conflictNoteTitle) {
        changed = true
      }
    }

    if (changed) {
      const nextNotes: NotesStore = {
        ...cur,
        pages: Array.from(pgMap.values()),
      }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, notes: nextNotes }
      this.patchHandler({ notes: nextNotes, conflictNoteTitle })
    }
  }

  private applyRemoteTasks(docs: Array<{ id: string; data: TaskDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.goalsTasks
    const map = new Map<string, TaskItem>(cur.tasks.map((t) => [t.id, t]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.tasks}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = map.get(id)
      if (existing && existing.updatedAt >= data.updatedAt) continue

      const { deleted, deviceId: _dev, ...rest } = data
      void _dev
      map.set(id, {
        ...rest,
        id,
        deletedAt: deleted ? data.updatedAt : null,
      })
      changed = true
    }

    if (changed) {
      const nextGt: GoalsTasksStore = { ...cur, tasks: Array.from(map.values()) }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, goalsTasks: nextGt }
      this.patchHandler({ goalsTasks: nextGt })
    }
  }

  private applyRemoteGoals(docs: Array<{ id: string; data: GoalDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.goalsTasks
    const map = new Map<string, GoalItem>(cur.goals.map((g) => [g.id, g]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.goals}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = map.get(id)
      if (existing && existing.updatedAt >= data.updatedAt) continue

      const { deleted, deviceId: _dev, ...rest } = data
      void _dev
      map.set(id, {
        ...rest,
        id,
        deletedAt: deleted ? data.updatedAt : null,
      })
      changed = true
    }

    if (changed) {
      const nextGt: GoalsTasksStore = { ...cur, goals: Array.from(map.values()) }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, goalsTasks: nextGt }
      this.patchHandler({ goalsTasks: nextGt })
    }
  }

  private applyRemoteTimerSessions(docs: Array<{ id: string; data: TimerSessionDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.timer
    const map = new Map<string, FocusSessionRecord>(cur.sessions.map((s) => [s.id, s]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.timerSessions}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)
      if (data.deleted) {
        if (map.delete(id)) changed = true
      } else if (data.session && !map.has(id)) {
        map.set(id, data.session)
        changed = true
      }
    }

    if (changed) {
      const nextTimer: TimerStore = {
        ...cur,
        sessions: Array.from(map.values()).sort((a, b) =>
          b.startedAtIso.localeCompare(a.startedAtIso),
        ),
      }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, timer: nextTimer }
      this.patchHandler({ timer: nextTimer })
    }
  }

  private applyRemoteReminders(docs: Array<{ id: string; data: ReminderDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.reminders
    const map = new Map<string, ReminderItem>(cur.reminders.map((r) => [r.id, r]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.reminders}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = map.get(id)
      if (existing && existing.updatedAt >= data.updatedAt) continue

      const { deleted, deviceId: _dev, ...rest } = data
      void _dev
      map.set(id, {
        ...rest,
        id,
        deletedAt: deleted ? data.updatedAt : null,
      })
      changed = true
    }

    if (changed) {
      const nextReminders: RemindersStore = {
        ...cur,
        reminders: Array.from(map.values()),
        updatedAt: new Date().toISOString(),
      }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, reminders: nextReminders }
      this.patchHandler({ reminders: nextReminders })
    }
  }

  private applyRemotePlaylists(docs: Array<{ id: string; data: PlaylistDoc }>) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const cur = this.lastKnownSnapshot.playlists
    const map = new Map<string, FocusPlaylist>(cur.playlists.map((p) => [p.id, p]))
    let changed = false

    for (const { id, data } of docs) {
      const key = `${FIRESTORE_COLLECTIONS.playlists}/${id}`
      this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
      this.lastSyncedUpdatedAt.set(key, data.updatedAt)

      const existing = map.get(id)
      if (existing && existing.updatedAt >= data.updatedAt) continue

      map.set(id, {
        id,
        name: data.name,
        emoji: data.emoji,
        color: data.color,
        description: data.description,
        tracks: data.tracks ?? [],
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        deletedAt: data.deleted ? data.updatedAt : null,
      })
      changed = true
    }

    if (changed) {
      const nextPlaylists: PlaylistsStore = {
        ...cur,
        playlists: Array.from(map.values()),
      }
      this.lastKnownSnapshot = { ...this.lastKnownSnapshot, playlists: nextPlaylists }
      this.patchHandler({ playlists: nextPlaylists })
    }
  }

  private applyRemoteSettings(data: SettingsDoc) {
    if (!this.patchHandler || !this.lastKnownSnapshot) return
    const key = `${FIRESTORE_COLLECTIONS.settings}/app`
    this.lastSyncedHashes.set(key, stableHash(omitTimestampsForHash(data as unknown as Record<string, unknown>)))
    this.lastSyncedUpdatedAt.set(key, data.updatedAt)

    const curSettingsAt = this.lastKnownSnapshot.settingsUpdatedAt || ''
    if (curSettingsAt && curSettingsAt >= data.updatedAt) {
      return
    }

    const patch: RemoteAppliedPatch = {}
    if (data.appSettings) {
      patch.settings = { ...DEFAULT_SETTINGS, ...loadSettings(), ...data.appSettings }
    }
    if (data.timerSettings && this.lastKnownSnapshot.timer) {
      patch.timer = {
        ...this.lastKnownSnapshot.timer,
        settings: data.timerSettings,
        categories: data.timerCategories ?? this.lastKnownSnapshot.timer.categories,
      }
    }
    if (data.goalsTasksSettings && this.lastKnownSnapshot.goalsTasks) {
      patch.goalsTasks = {
        ...this.lastKnownSnapshot.goalsTasks,
        settings: data.goalsTasksSettings,
        categories: data.goalsTasksCategories ?? this.lastKnownSnapshot.goalsTasks.categories,
        kanbanColumns: data.kanbanColumns ?? this.lastKnownSnapshot.goalsTasks.kanbanColumns,
        filterPresets: data.filterPresets ?? this.lastKnownSnapshot.goalsTasks.filterPresets,
        dayPlans: data.dayPlans ?? this.lastKnownSnapshot.goalsTasks.dayPlans,
        gamification: data.goalsTasksGamification ?? this.lastKnownSnapshot.goalsTasks.gamification,
      }
    }
    if (data.remindersSettings && this.lastKnownSnapshot.reminders) {
      patch.reminders = {
        ...this.lastKnownSnapshot.reminders,
        settings: data.remindersSettings,
        categories: data.remindersCategories ?? this.lastKnownSnapshot.reminders.categories,
        updatedAt: data.updatedAt,
      }
    }
    if (data.visionImages && Object.keys(data.visionImages).length > 0) {
      patch.visionImages = data.visionImages
    }
    if (Object.keys(patch).length > 0) {
      this.patchHandler(patch)
    }
  }

  /** Deletes all user documents across every Firestore collection on Delete Account. */
  async wipeCloudUserData(uid: string): Promise<void> {
    const db = getFirestoreInstance()
    if (!db) return
    this.stop()
    const colNames = Object.values(FIRESTORE_COLLECTIONS)
    for (const colName of colNames) {
      const snap = await getDocs(collection(db, 'users', uid, colName))
      if (snap.empty) continue
      for (let i = 0; i < snap.docs.length; i += BATCH_CHUNK_LIMIT) {
        const chunk = snap.docs.slice(i, i + BATCH_CHUNK_LIMIT)
        const batch = writeBatch(db)
        for (const d of chunk) {
          batch.delete(d.ref)
        }
        await batch.commit()
      }
    }
  }
}

type SyncOpPayload = Record<string, unknown>

export const firestoreSyncEngine = new FirestoreSyncEngine()

export type { QueryDocumentSnapshot }
