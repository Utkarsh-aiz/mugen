import React, { useMemo, useRef, useState } from 'react'
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FilePlus2,
  FolderPlus,
  MoreVertical,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react'
import { HABIT_COLOR_CHOICES } from '../../constants/palette'
import type { DailyHabit, WeekStartDay } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type {
  Notebook,
  NotebookCoverStyle,
  NotePage,
  NoteSection,
  NotesStore,
} from '../../types/notes'
import {
  getDaysInMonth,
  getJsDayOfWeek,
  getMonthName,
  getRelativeWeekdayIndex,
  getTodayParts,
} from '../../utils/calendar'
import {
  computePageStats,
  createEmptyBlock,
  createId,
  markdownToBlocks,
} from '../../utils/notesStorage'
import { NoteEditor } from './NoteEditor'

type NotesViewMode = 'notebooks' | 'recent' | 'favorites' | 'calendar' | 'trash'
type NotesSortMode = 'updated' | 'created' | 'alpha'

interface NotesWorkspaceProps {
  store: NotesStore
  habits: DailyHabit[]
  weekStart: WeekStartDay
  tasks?: TaskItem[]
  goals?: GoalItem[]
  onChangeStore: (updater: (prev: NotesStore) => NotesStore) => void
  onNotify: (message: string, onUndo?: () => void) => void
  onJumpToHabitTab: () => void
  onJumpToGoalsTab?: () => void
}

function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text
  const q = query.trim()
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="px-0.5 rounded bg-amber-300/70 text-black">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  )
}

export const NotesWorkspace: React.FC<NotesWorkspaceProps> = ({
  store,
  habits,
  weekStart,
  tasks = [],
  goals = [],
  onChangeStore,
  onNotify,
  onJumpToHabitTab,
  onJumpToGoalsTab,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [viewMode, setViewMode] = useState<NotesViewMode>('notebooks')
  const [sortBy, setSortBy] = useState<NotesSortMode>('updated')
  const [searchQuery, setSearchQuery] = useState('')
  const [tagFilter, setTagFilter] = useState<string>('')
  const [notebookFilter, setNotebookFilter] = useState<string>('')
  const [showArchived, setShowArchived] = useState(false)
  const [expandedNotebooks, setExpandedNotebooks] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(store.notebooks.map((n) => [n.id, true])),
  )
  const [editingNotebookId, setEditingNotebookId] = useState<string | null>(null)
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [savedIndicator, setSavedIndicator] = useState<'saved' | 'saving'>('saved')
  const [calYearMonth, setCalYearMonth] = useState(() => {
    const t = getTodayParts()
    return { year: t.year, month: t.month }
  })
  const [dragPageId, setDragPageId] = useState<string | null>(null)
  const [dragNotebookId, setDragNotebookId] = useState<string | null>(null)

  const mdImportRef = useRef<HTMLInputElement>(null)
  const jsonImportRef = useRef<HTMLInputElement>(null)
  const saveTimerRef = useRef<number | null>(null)

  const triggerSavePulse = (updater: (prev: NotesStore) => NotesStore) => {
    setSavedIndicator('saving')
    onChangeStore(updater)
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      setSavedIndicator('saved')
    }, 350)
  }

  const activeNotebooks = useMemo(
    () =>
      store.notebooks
        .filter((n) => !n.deletedAt && (showArchived || !n.archived))
        .sort((a, b) => a.order - b.order),
    [store.notebooks, showArchived],
  )

  const allTags = useMemo(() => {
    const set = new Set<string>()
    for (const p of store.pages) {
      if (!p.deletedAt) {
        for (const t of p.tags) set.add(t)
      }
    }
    return [...set].sort()
  }, [store.pages])

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = store.pages.filter((p) => {
      if (viewMode === 'trash') return Boolean(p.deletedAt)
      if (p.deletedAt) return false
      if (!showArchived && p.archived) return false
      if (viewMode === 'favorites' && !p.pinned) return false
      if (notebookFilter && p.notebookId !== notebookFilter) return false
      if (tagFilter && !p.tags.includes(tagFilter)) return false
      if (q) {
        const stats = computePageStats(p.blocks)
        const matchesTitle = p.title.toLowerCase().includes(q)
        const matchesBody = stats.plainText.toLowerCase().includes(q)
        const matchesTags = p.tags.some((t) => t.toLowerCase().includes(q))
        if (!matchesTitle && !matchesBody && !matchesTags) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') return a.title.localeCompare(b.title)
      if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt)
      return b.updatedAt.localeCompare(a.updatedAt)
    })
  }, [
    store.pages,
    viewMode,
    showArchived,
    notebookFilter,
    tagFilter,
    searchQuery,
    sortBy,
  ])

  const activePage =
    store.pages.find((p) => p.id === store.activePageId && !p.deletedAt) ??
    filteredPages[0] ??
    null

  const createNotebook = () => {
    const now = new Date().toISOString()
    const nb: Notebook = {
      id: createId('nb'),
      title: `Notebook ${store.notebooks.length + 1}`,
      emoji: '📓',
      color:
        HABIT_COLOR_CHOICES[
          store.notebooks.length % HABIT_COLOR_CHOICES.length
        ],
      coverStyle: 'dots',
      order: store.notebooks.length,
      createdAt: now,
      updatedAt: now,
    }
    triggerSavePulse((prev) => ({
      ...prev,
      notebooks: [...prev.notebooks, nb],
    }))
    setExpandedNotebooks((prev) => ({ ...prev, [nb.id]: true }))
    setEditingNotebookId(nb.id)
    onNotify(`Created notebook "${nb.title}"`)
  }

  const createSection = (notebookId: string) => {
    const now = new Date().toISOString()
    const count = store.sections.filter((s) => s.notebookId === notebookId).length
    const sec: NoteSection = {
      id: createId('sec'),
      notebookId,
      title: `Section ${count + 1}`,
      color: HABIT_COLOR_CHOICES[count % HABIT_COLOR_CHOICES.length],
      order: count,
      createdAt: now,
      updatedAt: now,
    }
    triggerSavePulse((prev) => ({
      ...prev,
      sections: [...prev.sections, sec],
    }))
    setEditingSectionId(sec.id)
  }

  const createPage = (
    notebookId?: string,
    sectionId: string | null = null,
    opts?: { title?: string; emoji?: string; journalDate?: string },
  ) => {
    const targetNbId = notebookId || activeNotebooks[0]?.id || store.notebooks[0]?.id
    if (!targetNbId) return
    const now = new Date().toISOString()
    const nb = store.notebooks.find((n) => n.id === targetNbId)
    const pg: NotePage = {
      id: createId('pg'),
      notebookId: targetNbId,
      sectionId,
      title: opts?.title ?? 'Untitled Note',
      emoji: opts?.emoji ?? '📝',
      coverColor: nb?.color ?? '#F29BB5',
      backgroundStyle: 'plain',
      tags: opts?.journalDate ? ['journal'] : [],
      pinned: false,
      journalDate: opts?.journalDate ?? null,
      blocks: [createEmptyBlock('paragraph', '')],
      order: store.pages.length,
      createdAt: now,
      updatedAt: now,
    }
    triggerSavePulse((prev) => ({
      ...prev,
      pages: [pg, ...prev.pages],
      activePageId: pg.id,
    }))
    setViewMode('notebooks')
    setExpandedNotebooks((prev) => ({ ...prev, [targetNbId]: true }))
  }

  const openOrCreateJournalForDate = (dateKey: string) => {
    const existing = store.pages.find(
      (p) => !p.deletedAt && p.journalDate === dateKey,
    )
    if (existing) {
      triggerSavePulse((prev) => ({ ...prev, activePageId: existing.id }))
      setViewMode('notebooks')
      return
    }
    createPage(activeNotebooks[0]?.id, null, {
      title: `Daily Journal · ${dateKey}`,
      emoji: '📔',
      journalDate: dateKey,
    })
  }

  const duplicatePage = (page: NotePage) => {
    const now = new Date().toISOString()
    const copy: NotePage = {
      ...page,
      id: createId('pg'),
      title: `${page.title} (Copy)`,
      blocks: page.blocks.map((b) => ({ ...b, id: createId('blk') })),
      createdAt: now,
      updatedAt: now,
    }
    triggerSavePulse((prev) => ({
      ...prev,
      pages: [copy, ...prev.pages],
      activePageId: copy.id,
    }))
    onNotify(`Duplicated "${page.title}"`)
  }

  const softDeletePage = (page: NotePage) => {
    const snapshot = store
    const now = new Date().toISOString()
    triggerSavePulse((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === page.id ? { ...p, deletedAt: now } : p,
      ),
      activePageId:
        prev.activePageId === page.id
          ? prev.pages.find((p) => p.id !== page.id && !p.deletedAt)?.id ?? null
          : prev.activePageId,
    }))
    onNotify(`Moved "${page.title}" to Trash`, () => {
      onChangeStore(() => snapshot)
    })
  }

  const softDeleteNotebook = (nb: Notebook) => {
    const snapshot = store
    const now = new Date().toISOString()
    triggerSavePulse((prev) => ({
      ...prev,
      notebooks: prev.notebooks.map((n) =>
        n.id === nb.id ? { ...n, deletedAt: now } : n,
      ),
      pages: prev.pages.map((p) =>
        p.notebookId === nb.id && !p.deletedAt ? { ...p, deletedAt: now } : p,
      ),
    }))
    onNotify(`Moved notebook "${nb.title}" to Trash`, () => {
      onChangeStore(() => snapshot)
    })
  }

  const handleImportMarkdown = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const { title, blocks } = markdownToBlocks(reader.result)
        const targetNbId = activeNotebooks[0]?.id || store.notebooks[0]?.id
        if (!targetNbId) return
        const now = new Date().toISOString()
        const pg: NotePage = {
          id: createId('pg'),
          notebookId: targetNbId,
          sectionId: null,
          title,
          emoji: '📄',
          coverColor: '#6FA8DC',
          backgroundStyle: 'plain',
          tags: ['imported'],
          pinned: false,
          blocks,
          order: store.pages.length,
          createdAt: now,
          updatedAt: now,
        }
        triggerSavePulse((prev) => ({
          ...prev,
          pages: [pg, ...prev.pages],
          activePageId: pg.id,
        }))
        onNotify(`Imported "${title}" from Markdown`)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleExportNotesJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mugen-notes-${getTodayParts().dateKey}.json`
    a.click()
    URL.revokeObjectURL(url)
    onNotify('Exported Notes JSON backup')
  }

  const handleImportNotesJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        try {
          const parsed = JSON.parse(reader.result) as NotesStore
          if (Array.isArray(parsed.notebooks) && Array.isArray(parsed.pages)) {
            triggerSavePulse(() => parsed)
            onNotify('Imported Notes backup')
          }
        } catch {
          onNotify('Invalid Notes JSON file')
        }
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // Calendar grid computation for Notes Calendar View
  const calDaysInMonth = getDaysInMonth(calYearMonth.year, calYearMonth.month)
  const calOffset = getRelativeWeekdayIndex(
    getJsDayOfWeek(calYearMonth.year, calYearMonth.month, 1),
    weekStart,
  )
  const notesByDate = useMemo(() => {
    const map = new Map<string, NotePage[]>()
    for (const p of store.pages) {
      if (p.deletedAt) continue
      const key = p.journalDate || p.createdAt.slice(0, 10)
      const arr = map.get(key) ?? []
      arr.push(p)
      map.set(key, arr)
    }
    return map
  }, [store.pages])

  const renderPageRow = (page: NotePage) => {
    const isActive = activePage?.id === page.id
    const stats = computePageStats(page.blocks)
    return (
      <div
        key={page.id}
        draggable
        onDragStart={() => setDragPageId(page.id)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => {
          if (!dragPageId || dragPageId === page.id) return
          triggerSavePulse((prev) => {
            const pages = [...prev.pages]
            const fromIdx = pages.findIndex((x) => x.id === dragPageId)
            const toIdx = pages.findIndex((x) => x.id === page.id)
            if (fromIdx < 0 || toIdx < 0) return prev
            const [moved] = pages.splice(fromIdx, 1)
            moved.notebookId = page.notebookId
            moved.sectionId = page.sectionId
            pages.splice(toIdx, 0, moved)
            return { ...prev, pages }
          })
          setDragPageId(null)
        }}
        className={`group rounded-lg px-2 py-1.5 flex items-center justify-between gap-1.5 text-xs cursor-pointer smooth-transition ${
          isActive
            ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold'
            : 'hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            triggerSavePulse((prev) => ({ ...prev, activePageId: page.id }))
            if (window.innerWidth < 768) setSidebarOpen(false)
          }}
          className="flex-1 flex items-center gap-1.5 text-left min-w-0 cursor-pointer"
        >
          <span className="shrink-0">{page.emoji}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate">
              {highlightMatch(page.title || 'Untitled', searchQuery)}
            </div>
            {searchQuery.trim() && stats.plainText && (
              <div className="text-[10px] opacity-70 truncate">
                {highlightMatch(stats.plainText.slice(0, 60), searchQuery)}
              </div>
            )}
          </div>
          {page.pinned && <Star className="w-3 h-3 text-amber-500 shrink-0 fill-amber-400" />}
        </button>

        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="Duplicate"
            onClick={(e) => {
              e.stopPropagation()
              duplicatePage(page)
            }}
            className="p-0.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            title="Archive"
            onClick={(e) => {
              e.stopPropagation()
              triggerSavePulse((prev) => ({
                ...prev,
                pages: prev.pages.map((p) =>
                  p.id === page.id ? { ...p, archived: !p.archived } : p,
                ),
              }))
            }}
            className="p-0.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Archive className="w-3 h-3" />
          </button>
          <button
            type="button"
            title="Trash"
            onClick={(e) => {
              e.stopPropagation()
              softDeletePage(page)
            }}
            className="p-0.5 rounded text-rose-500 hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <input
        ref={mdImportRef}
        type="file"
        accept=".md,.markdown,text/markdown,text/plain"
        className="hidden"
        onChange={handleImportMarkdown}
      />
      <input
        ref={jsonImportRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportNotesJson}
      />

      {/* Top Notes Action Bar */}
      <div className="no-print bujo-card px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle notes sidebar"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            Notebooks &amp; Pages
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => openOrCreateJournalForDate(getTodayParts().dateKey)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--accent-primary)]/40 flex items-center gap-1 cursor-pointer hover:opacity-90"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Daily Journal
          </button>
          <button
            type="button"
            onClick={() => createPage()}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--title-green)] text-white flex items-center gap-1 cursor-pointer hover:opacity-90"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Note
          </button>
          <button
            type="button"
            onClick={() => mdImportRef.current?.click()}
            title="Import Markdown (.md)"
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span className="hidden sm:inline">Import .md</span>
          </button>
          <button
            type="button"
            onClick={handleExportNotesJson}
            title="Export Notes JSON"
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">JSON</span>
          </button>
          <button
            type="button"
            onClick={() => jsonImportRef.current?.click()}
            title="Restore Notes JSON"
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer"
          >
            Restore
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
        {/* Left Sidebar: Notebooks, Sections, Pages, Search, Filters */}
        {sidebarOpen && (
          <aside className="no-print md:col-span-4 lg:col-span-3 bujo-card p-3 space-y-3">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, tags..."
                aria-label="Search notes"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
              />
            </div>

            {/* View Switcher Pills */}
            <div className="grid grid-cols-5 gap-1 text-[10px] font-bold">
              {(
                [
                  ['notebooks', 'All', <BookOpen key="a" className="w-3.5 h-3.5" />],
                  ['recent', 'Recent', <Clock key="r" className="w-3.5 h-3.5" />],
                  ['favorites', 'Favs', <Star key="f" className="w-3.5 h-3.5" />],
                  ['calendar', 'Cal', <CalendarDays key="c" className="w-3.5 h-3.5" />],
                  ['trash', 'Trash', <Trash2 key="t" className="w-3.5 h-3.5" />],
                ] as Array<[NotesViewMode, string, React.ReactNode]>
              ).map(([mode, label, icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`py-1.5 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    viewMode === mode
                      ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:opacity-85'
                  }`}
                >
                  {icon}
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Filters & Sort */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as NotesSortMode)}
                aria-label="Sort notes"
                className="px-2 py-1 rounded-md border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="updated">Recently edited</option>
                <option value="created">Date created</option>
                <option value="alpha">Title A–Z</option>
              </select>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by tag"
                className="px-2 py-1 rounded-md border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">All tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
                <span>Show archived</span>
              </label>
              <button
                type="button"
                onClick={createNotebook}
                className="font-bold text-[var(--title-green)] flex items-center gap-0.5 cursor-pointer"
              >
                <FolderPlus className="w-3 h-3" /> New Notebook
              </button>
            </div>

            {/* Notebooks Tree OR Flat Filtered List */}
            {viewMode === 'notebooks' && !searchQuery.trim() && !tagFilter ? (
              <div className="space-y-2 max-h-[540px] overflow-y-auto thin-scroll pr-0.5">
                {activeNotebooks.map((nb) => {
                  const isExpanded = expandedNotebooks[nb.id] ?? true
                  const nbSections = store.sections
                    .filter(
                      (s) =>
                        s.notebookId === nb.id &&
                        !s.deletedAt &&
                        (showArchived || !s.archived),
                    )
                    .sort((a, b) => a.order - b.order)
                  const nbPages = filteredPages.filter(
                    (p) => p.notebookId === nb.id,
                  )

                  return (
                    <div
                      key={nb.id}
                      draggable
                      onDragStart={() => setDragNotebookId(nb.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragNotebookId || dragNotebookId === nb.id) return
                        triggerSavePulse((prev) => {
                          const list = [...prev.notebooks]
                          const fi = list.findIndex((x) => x.id === dragNotebookId)
                          const ti = list.findIndex((x) => x.id === nb.id)
                          if (fi < 0 || ti < 0) return prev
                          const [moved] = list.splice(fi, 1)
                          list.splice(ti, 0, moved)
                          return {
                            ...prev,
                            notebooks: list.map((x, idx) => ({ ...x, order: idx })),
                          }
                        })
                        setDragNotebookId(null)
                      }}
                      className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] overflow-hidden"
                    >
                      {/* Notebook Header with Cover Color */}
                      <div
                        style={{
                          borderLeft: `4px solid ${nb.color}`,
                          backgroundColor: `${nb.color}18`,
                        }}
                        className="px-2 py-1.5 flex items-center justify-between gap-1"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNotebooks((prev) => ({
                              ...prev,
                              [nb.id]: !isExpanded,
                            }))
                          }
                          className="flex-1 flex items-center gap-1.5 text-left text-xs font-bold min-w-0 cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{nb.emoji}</span>
                          <span className="truncate">{nb.title}</span>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            title="New page in notebook"
                            onClick={() => createPage(nb.id, null)}
                            className="p-1 rounded hover:bg-[var(--bg-card)] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Customize notebook"
                            onClick={() =>
                              setEditingNotebookId((cur) =>
                                cur === nb.id ? null : nb.id,
                              )
                            }
                            className="p-1 rounded hover:bg-[var(--bg-card)] cursor-pointer"
                          >
                            <MoreVertical className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Notebook Customize Drawer */}
                      {editingNotebookId === nb.id && (
                        <div className="p-2 bg-[var(--bg-subtle)] border-t border-[var(--border-cell)] space-y-1.5 text-[11px]">
                          <input
                            type="text"
                            value={nb.title}
                            onChange={(e) =>
                              triggerSavePulse((prev) => ({
                                ...prev,
                                notebooks: prev.notebooks.map((n) =>
                                  n.id === nb.id
                                    ? { ...n, title: e.target.value }
                                    : n,
                                ),
                              }))
                            }
                            aria-label="Notebook title"
                            className="w-full px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)]"
                          />
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex gap-1">
                              {HABIT_COLOR_CHOICES.slice(0, 6).map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  style={{ backgroundColor: c }}
                                  onClick={() =>
                                    triggerSavePulse((prev) => ({
                                      ...prev,
                                      notebooks: prev.notebooks.map((n) =>
                                        n.id === nb.id ? { ...n, color: c } : n,
                                      ),
                                    }))
                                  }
                                  className="w-3.5 h-3.5 rounded-full cursor-pointer"
                                />
                              ))}
                            </div>
                            <select
                              value={nb.coverStyle}
                              onChange={(e) =>
                                triggerSavePulse((prev) => ({
                                  ...prev,
                                  notebooks: prev.notebooks.map((n) =>
                                    n.id === nb.id
                                      ? {
                                          ...n,
                                          coverStyle: e.target
                                            .value as NotebookCoverStyle,
                                        }
                                      : n,
                                  ),
                                }))
                              }
                              className="px-1 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px]"
                            >
                              <option value="solid">Solid</option>
                              <option value="dots">Dots</option>
                              <option value="stripes">Stripes</option>
                              <option value="waves">Waves</option>
                            </select>
                          </div>
                          <div className="flex flex-wrap gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => createSection(nb.id)}
                              className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] cursor-pointer"
                            >
                              + Section
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                triggerSavePulse((prev) => ({
                                  ...prev,
                                  notebooks: prev.notebooks.map((n) =>
                                    n.id === nb.id
                                      ? { ...n, archived: !n.archived }
                                      : n,
                                  ),
                                }))
                              }}
                              className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] cursor-pointer"
                            >
                              {nb.archived ? 'Unarchive' : 'Archive'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                softDeleteNotebook(nb)
                                setEditingNotebookId(null)
                              }}
                              className="px-2 py-0.5 rounded border border-rose-300 text-rose-500 text-[10px] cursor-pointer"
                            >
                              Trash
                            </button>
                          </div>
                        </div>
                      )}

                      {isExpanded && (
                        <div className="p-1.5 space-y-1.5">
                          {/* Sections inside notebook */}
                          {nbSections.map((sec) => {
                            const secPages = nbPages.filter(
                              (p) => p.sectionId === sec.id,
                            )
                            return (
                              <div key={sec.id} className="space-y-0.5">
                                <div className="px-1.5 py-0.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                  {editingSectionId === sec.id ? (
                                    <input
                                      type="text"
                                      value={sec.title}
                                      autoFocus
                                      onBlur={() => setEditingSectionId(null)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') setEditingSectionId(null)
                                      }}
                                      onChange={(e) =>
                                        triggerSavePulse((prev) => ({
                                          ...prev,
                                          sections: prev.sections.map((s) =>
                                            s.id === sec.id
                                              ? { ...s, title: e.target.value }
                                              : s,
                                          ),
                                        }))
                                      }
                                      className="flex-1 bg-[var(--bg-input)] px-1 rounded border border-[var(--border-card)]"
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setEditingSectionId(sec.id)}
                                      className="flex items-center gap-1 cursor-pointer"
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full"
                                        style={{ backgroundColor: sec.color }}
                                      />
                                      <span>{sec.title}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => createPage(nb.id, sec.id)}
                                    title="Add page to section"
                                    className="hover:text-[var(--text-primary)] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="pl-2 space-y-0.5">
                                  {secPages.map(renderPageRow)}
                                </div>
                              </div>
                            )
                          })}

                          {/* Unsectioned pages in notebook */}
                          {nbPages
                            .filter(
                              (p) =>
                                !p.sectionId ||
                                !nbSections.some((s) => s.id === p.sectionId),
                            )
                            .map(renderPageRow)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : viewMode === 'trash' ? (
              <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Trash ({filteredPages.length})</span>
                  {filteredPages.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerSavePulse((prev) => ({
                          ...prev,
                          pages: prev.pages.filter((p) => !p.deletedAt),
                          notebooks: prev.notebooks.filter((n) => !n.deletedAt),
                        }))
                      }
                      className="text-rose-500 text-[10px] cursor-pointer"
                    >
                      Empty Trash
                    </button>
                  )}
                </div>
                {filteredPages.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    Trash is empty 🌿
                  </div>
                ) : (
                  filteredPages.map((p) => (
                    <div
                      key={p.id}
                      className="px-2 py-1.5 rounded-lg border border-[var(--border-cell)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">
                        {p.emoji} {p.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerSavePulse((prev) => ({
                            ...prev,
                            pages: prev.pages.map((x) =>
                              x.id === p.id ? { ...x, deletedAt: null } : x,
                            ),
                            notebooks: prev.notebooks.map((n) =>
                              n.id === p.notebookId
                                ? { ...n, deletedAt: null }
                                : n,
                            ),
                            activePageId: p.id,
                          }))
                          setViewMode('notebooks')
                          onNotify(`Restored "${p.title}"`)
                        }}
                        className="text-[10px] font-bold text-[var(--title-green)] flex items-center gap-0.5 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-1 max-h-[500px] overflow-y-auto">
                {notebookFilter && (
                  <button
                    type="button"
                    onClick={() => setNotebookFilter('')}
                    className="text-[10px] text-[var(--title-green)] underline cursor-pointer"
                  >
                    Clear notebook filter
                  </button>
                )}
                {filteredPages.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No matching notes found ✨
                  </div>
                ) : (
                  filteredPages.map(renderPageRow)
                )}
              </div>
            )}
          </aside>
        )}

        {/* Right Main Area: Calendar View OR Active Page Editor */}
        <div
          className={
            sidebarOpen ? 'md:col-span-8 lg:col-span-9' : 'md:col-span-12'
          }
        >
          {viewMode === 'calendar' ? (
            <div className="bujo-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCalYearMonth((c) =>
                        c.month === 1
                          ? { year: c.year - 1, month: 12 }
                          : { year: c.year, month: c.month - 1 },
                      )
                    }
                    className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-sm font-bold uppercase tracking-wider">
                    {getMonthName(calYearMonth.month)} {calYearMonth.year} · Notes Calendar
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCalYearMonth((c) =>
                        c.month === 12
                          ? { year: c.year + 1, month: 1 }
                          : { year: c.year, month: c.month + 1 },
                      )
                    }
                    className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openOrCreateJournalForDate(getTodayParts().dateKey)}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--title-green)] text-white cursor-pointer"
                >
                  Today&apos;s Journal
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-[var(--text-muted)]">
                {(weekStart === 'sun'
                  ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                  : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                ).map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: calOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-20" />
                ))}
                {Array.from({ length: calDaysInMonth }, (_, idx) => {
                  const day = idx + 1
                  const dateKey = `${calYearMonth.year}-${String(
                    calYearMonth.month,
                  ).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                  const dayNotes = notesByDate.get(dateKey) ?? []
                  const isToday = dateKey === getTodayParts().dateKey

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => openOrCreateJournalForDate(dateKey)}
                      className={`h-20 rounded-xl border p-1.5 text-left flex flex-col justify-between cursor-pointer hover:border-[var(--accent-primary)] smooth-transition ${
                        isToday
                          ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/40'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/60'
                      }`}
                    >
                      <span className="text-xs font-bold tabular-nums">{day}</span>
                      <div className="space-y-0.5 overflow-hidden">
                        {dayNotes.slice(0, 2).map((n) => (
                          <div
                            key={n.id}
                            className="text-[9px] truncate px-1 rounded bg-[var(--bg-card)] border border-[var(--border-cell)]"
                          >
                            {n.emoji} {n.title}
                          </div>
                        ))}
                        {dayNotes.length > 2 && (
                          <div className="text-[9px] text-[var(--text-muted)]">
                            +{dayNotes.length - 2} more
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : activePage ? (
            <NoteEditor
              key={activePage.id}
              page={activePage}
              habits={habits}
              savedIndicator={savedIndicator}
              onUpdatePage={(patch) =>
                triggerSavePulse((prev) => ({
                  ...prev,
                  pages: prev.pages.map((p) =>
                    p.id === activePage.id
                      ? { ...p, ...patch, updatedAt: new Date().toISOString() }
                      : p,
                  ),
                }))
              }
              onDeletePage={() => softDeletePage(activePage)}
              onJumpToHabitTab={onJumpToHabitTab}
              linkedTasks={tasks.filter(
                (t) => !t.deletedAt && t.linkedNoteIds?.includes(activePage.id),
              )}
              linkedGoals={goals.filter(
                (g) => !g.deletedAt && g.linkedNoteIds?.includes(activePage.id),
              )}
              onJumpToGoalsTab={onJumpToGoalsTab}
            />
          ) : (
            <div className="bujo-card p-10 text-center space-y-3">
              <div className="text-4xl">✨📝</div>
              <h3 className="text-base font-bold">Your fresh canvas awaits!</h3>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                Create a page, start today&apos;s Daily Journal, or import a Markdown note.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => createPage()}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--title-green)] text-white cursor-pointer"
                >
                  + Create New Note
                </button>
                <button
                  type="button"
                  onClick={() => openOrCreateJournalForDate(getTodayParts().dateKey)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--header-strip)] text-[var(--header-strip-text)] cursor-pointer"
                >
                  Daily Journal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
