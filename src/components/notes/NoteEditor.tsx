import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bold,
  Check,
  CheckSquare,
  Code2,
  Download,
  Heading1,
  Heading2,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  PenTool,
  Pin,
  Plus,
  Printer,
  Quote,
  Strikethrough,
  Table2,
  Tag,
  Trash2,
  Underline,
  X,
} from 'lucide-react'
import { EMOJI_CHOICES, HABIT_COLOR_CHOICES } from '../../constants/palette'
import type { DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type {
  NoteBackgroundStyle,
  NoteBlock,
  NoteBlockType,
  NotePage,
} from '../../types/notes'
import {
  computePageStats,
  createEmptyBlock,
  pageToMarkdown,
  stripHtmlToText,
} from '../../utils/notesStorage'
import { fileToCompressedDataUrl, MAX_IMAGE_DATA_URL_CHARS } from '../../services/data/imageUtils'
import { SketchBlock } from './SketchBlock'

interface NoteEditorProps {
  page: NotePage
  habits: DailyHabit[]
  savedIndicator: 'saved' | 'saving'
  linkedTasks?: TaskItem[]
  linkedGoals?: GoalItem[]
  onUpdatePage: (patch: Partial<NotePage>) => void
  onDeletePage: () => void
  onJumpToHabitTab?: () => void
  onJumpToGoalsTab?: () => void
}

interface SlashCommandItem {
  type: NoteBlockType
  label: string
  hint: string
  icon: React.ReactNode
}

const SLASH_ITEMS: SlashCommandItem[] = [
  { type: 'paragraph', label: 'Text', hint: 'Plain paragraph', icon: <span className="text-xs font-bold">¶</span> },
  { type: 'heading1', label: 'Heading 1', hint: 'Big section title', icon: <Heading1 className="w-3.5 h-3.5" /> },
  { type: 'heading2', label: 'Heading 2', hint: 'Medium heading', icon: <Heading2 className="w-3.5 h-3.5" /> },
  { type: 'heading3', label: 'Heading 3', hint: 'Small heading', icon: <span className="text-[10px] font-bold">H3</span> },
  { type: 'bullet', label: 'Bullet List', hint: 'Unordered list item', icon: <List className="w-3.5 h-3.5" /> },
  { type: 'numbered', label: 'Numbered List', hint: 'Ordered list item', icon: <ListOrdered className="w-3.5 h-3.5" /> },
  { type: 'todo', label: 'To-do Checklist', hint: 'Interactive checkbox', icon: <CheckSquare className="w-3.5 h-3.5" /> },
  { type: 'quote', label: 'Quote', hint: 'Highlight callout quote', icon: <Quote className="w-3.5 h-3.5" /> },
  { type: 'code', label: 'Code Block', hint: 'Monospace snippet', icon: <Code2 className="w-3.5 h-3.5" /> },
  { type: 'divider', label: 'Divider', hint: 'Horizontal separator', icon: <Minus className="w-3.5 h-3.5" /> },
  { type: 'table', label: 'Table', hint: 'Editable rows & columns', icon: <Table2 className="w-3.5 h-3.5" /> },
  { type: 'image', label: 'Image', hint: 'Upload or paste image', icon: <ImagePlus className="w-3.5 h-3.5" /> },
  { type: 'sketch', label: 'Sketch Canvas', hint: 'Freehand drawing block', icon: <PenTool className="w-3.5 h-3.5" /> },
]

const HIGHLIGHT_SWATCHES = ['#FDE68A', '#FBCFE8', '#BBF7D0', '#BFDBFE', '#DDD6FE']
const TEXT_COLOR_SWATCHES = ['#221D24', '#E11D48', '#D97706', '#2E6F40', '#2563EB', '#7C3AED']

/** Editable rich block keeping cursor stable without clobbering DOM during typing */
const RichEditableBlock: React.FC<{
  block: NoteBlock
  className: string
  placeholder: string
  onFocusBlock: () => void
  onChangeHtml: (html: string) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void
}> = ({ block, className, placeholder, onFocusBlock, onChangeHtml, onKeyDown }) => {
  const ref = useRef<HTMLDivElement>(null)
  const lastHtmlRef = useRef(block.content)

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== block.content) {
      if (document.activeElement !== ref.current) {
        ref.current.innerHTML = block.content
        lastHtmlRef.current = block.content
      }
    }
  }, [block.id, block.content])

  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = block.content
      lastHtmlRef.current = block.content
    }
    // Initialize content on mount / block id change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id])

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      data-note-block={block.id}
      data-placeholder={placeholder}
      onFocus={onFocusBlock}
      onInput={(e) => {
        const next = e.currentTarget.innerHTML
        lastHtmlRef.current = next
        onChangeHtml(next)
      }}
      onKeyDown={onKeyDown}
      className={`note-editable focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-[var(--text-muted)]/55 ${className}`}
    />
  )
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  page,
  habits,
  savedIndicator,
  linkedTasks = [],
  linkedGoals = [],
  onUpdatePage,
  onDeletePage,
  onJumpToHabitTab,
  onJumpToGoalsTab,
}) => {
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(
    page.blocks[0]?.id ?? null,
  )
  const [slashState, setSlashState] = useState<{
    blockId: string
    query: string
    index: number
  } | null>(null)
  const [tagDraft, setTagDraft] = useState('')
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false)
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false)
  const [textColorMenuOpen, setTextColorMenuOpen] = useState(false)
  const imageUploadRef = useRef<HTMLInputElement>(null)

  const stats = useMemo(() => computePageStats(page.blocks), [page.blocks])
  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived && h.name.trim().length > 0),
    [habits],
  )
  const linkedHabit = activeHabits.find((h) => h.id === page.linkedHabitId)

  const filteredSlashItems = useMemo(() => {
    if (!slashState) return []
    const q = slashState.query.toLowerCase()
    if (!q) return SLASH_ITEMS
    return SLASH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q),
    )
  }, [slashState])

  const updateBlocks = (nextBlocks: NoteBlock[]) => {
    onUpdatePage({ blocks: nextBlocks })
  }

  const updateSingleBlock = (blockId: string, patch: Partial<NoteBlock>) => {
    updateBlocks(
      page.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    )
  }

  const insertBlockAfter = (
    afterBlockId: string | null,
    newBlock: NoteBlock,
    focusNew = true,
  ) => {
    const idx = afterBlockId
      ? page.blocks.findIndex((b) => b.id === afterBlockId)
      : page.blocks.length - 1
    const insertAt = idx >= 0 ? idx + 1 : page.blocks.length
    const next = [...page.blocks]
    next.splice(insertAt, 0, newBlock)
    updateBlocks(next)
    if (focusNew) {
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(
          `[data-note-block="${newBlock.id}"]`,
        )
        el?.focus()
      }, 20)
    }
  }

  const deleteBlock = (blockId: string) => {
    if (page.blocks.length <= 1) {
      updateBlocks([createEmptyBlock('paragraph', '')])
      return
    }
    const idx = page.blocks.findIndex((b) => b.id === blockId)
    const next = page.blocks.filter((b) => b.id !== blockId)
    updateBlocks(next)
    const prevBlock = next[Math.max(0, idx - 1)]
    if (prevBlock) {
      window.setTimeout(() => {
        document
          .querySelector<HTMLElement>(`[data-note-block="${prevBlock.id}"]`)
          ?.focus()
      }, 20)
    }
  }

  const applySlashCommand = (blockId: string, type: NoteBlockType) => {
    setSlashState(null)
    if (type === 'image') {
      imageUploadRef.current?.click()
      updateSingleBlock(blockId, { content: '' })
      return
    }
    if (type === 'table') {
      const tbl = createEmptyBlock('table')
      updateBlocks(page.blocks.map((b) => (b.id === blockId ? tbl : b)))
      return
    }
    if (type === 'sketch') {
      const sk = createEmptyBlock('sketch')
      updateBlocks(page.blocks.map((b) => (b.id === blockId ? sk : b)))
      return
    }
    if (type === 'divider') {
      const div = createEmptyBlock('divider')
      const para = createEmptyBlock('paragraph')
      const idx = page.blocks.findIndex((b) => b.id === blockId)
      const next = [...page.blocks]
      next.splice(idx, 1, div, para)
      updateBlocks(next)
      return
    }

    updateSingleBlock(blockId, {
      type,
      content: '',
      checked: type === 'todo' ? false : undefined,
    })
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-note-block="${blockId}"]`,
      )
      if (el) {
        el.innerHTML = ''
        el.focus()
      }
    }, 15)
  }

  const execInlineFormat = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value)
    if (focusedBlockId) {
      const el = document.querySelector<HTMLElement>(
        `[data-note-block="${focusedBlockId}"]`,
      )
      if (el) {
        updateSingleBlock(focusedBlockId, { content: el.innerHTML })
      }
    }
  }

  const handleInsertLink = () => {
    const url = window.prompt('Enter URL (https://...):', 'https://')
    if (!url || !url.trim()) return
    execInlineFormat('createLink', url.trim())
  }

  const handleImageFile = async (file: File) => {
    try {
      const compressed = await fileToCompressedDataUrl(file, {
        maxEdgePx: 1200,
        quality: 0.76,
        maxChars: MAX_IMAGE_DATA_URL_CHARS,
      })
      const imgBlk = createEmptyBlock('image')
      imgBlk.mediaDataUrl = compressed
      insertBlockAfter(focusedBlockId, imgBlk, false)
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : 'Image is too large for free cloud sync.',
      )
    }
  }

  const handleEditorPaste = (e: React.ClipboardEvent) => {
    const files = e.clipboardData?.files
    if (files && files.length > 0) {
      const imgFile = Array.from(files).find((f) => f.type.startsWith('image/'))
      if (imgFile) {
        e.preventDefault()
        handleImageFile(imgFile)
      }
    }
  }

  const handleExportMarkdown = () => {
    const md = pageToMarkdown(page)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(page.title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const backgroundClass =
    page.backgroundStyle === 'lined'
      ? 'note-bg-lined'
      : page.backgroundStyle === 'grid'
        ? 'note-bg-grid'
        : page.backgroundStyle === 'dotted'
          ? 'note-bg-dotted'
          : ''

  const numberedByBlockId = useMemo(() => {
    const map: Record<string, number> = {}
    let counter = 0
    for (const blk of page.blocks) {
      if (blk.type === 'numbered') {
        counter += 1
        map[blk.id] = counter
      } else {
        counter = 0
      }
    }
    return map
  }, [page.blocks])

  return (
    <div
      className="bujo-card flex flex-col min-h-[560px]"
      onPaste={handleEditorPaste}
    >
      <input
        ref={imageUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleImageFile(f)
          e.target.value = ''
        }}
      />

      {/* Cover Banner */}
      <div
        className="h-14 px-4 flex items-center justify-between transition-colors"
        style={{
          background: `linear-gradient(120deg, ${page.coverColor}55, ${page.coverColor}22)`,
          borderBottom: '1px solid var(--border-card)',
        }}
      >
        <div className="flex items-center gap-1.5">
          {HABIT_COLOR_CHOICES.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Page cover color ${c}`}
              onClick={() => onUpdatePage({ coverColor: c })}
              style={{ backgroundColor: c }}
              className={`w-4 h-4 rounded-full border border-white/70 cursor-pointer transition-transform hover:scale-110 ${
                page.coverColor === c ? 'ring-2 ring-[var(--text-primary)]' : ''
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-bold">
          <span
            className={`px-2 py-0.5 rounded-full border ${
              savedIndicator === 'saved'
                ? 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] border-[var(--title-green)]/30'
                : 'bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-card)]'
            }`}
          >
            {savedIndicator === 'saved' ? 'Saved ✓' : 'Saving...'}
          </span>

          <button
            type="button"
            onClick={() => onUpdatePage({ pinned: !page.pinned })}
            aria-pressed={page.pinned}
            title="Pin / Favorite page"
            className={`p-1.5 rounded-lg border cursor-pointer ${
              page.pinned
                ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-card)] border-[var(--border-card)]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            title="Export page as Markdown (.md)"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer hover:opacity-80"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print / Export PDF"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer hover:opacity-80"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeletePage}
            title="Move page to Trash"
            aria-label="Move page to Trash"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-rose-500 cursor-pointer hover:opacity-80"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rich Text Formatting Toolbar */}
      <div className="no-print px-3 py-1.5 border-b border-[var(--border-card)] bg-[var(--bg-subtle)] flex flex-wrap items-center gap-1 text-xs">
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            execInlineFormat('bold')
          }}
          title="Bold"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            execInlineFormat('italic')
          }}
          title="Italic"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            execInlineFormat('underline')
          }}
          title="Underline"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            execInlineFormat('strikeThrough')
          }}
          title="Strikethrough"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[var(--border-card)] mx-0.5" />

        {/* Highlight & Text Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setHighlightMenuOpen((v) => !v)
              setTextColorMenuOpen(false)
            }}
            title="Highlight color"
            className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          {highlightMenuOpen && (
            <div className="absolute left-0 top-8 z-30 bujo-card p-1.5 flex gap-1 shadow-lg">
              {HIGHLIGHT_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    execInlineFormat('hiliteColor', c)
                    setHighlightMenuOpen(false)
                  }}
                  style={{ backgroundColor: c }}
                  className="w-5 h-5 rounded border border-black/15 cursor-pointer"
                />
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setTextColorMenuOpen((v) => !v)
              setHighlightMenuOpen(false)
            }}
            title="Text color"
            className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          {textColorMenuOpen && (
            <div className="absolute left-0 top-8 z-30 bujo-card p-1.5 flex gap-1 shadow-lg">
              {TEXT_COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    execInlineFormat('foreColor', c)
                    setTextColorMenuOpen(false)
                  }}
                  style={{ backgroundColor: c }}
                  className="w-5 h-5 rounded-full border border-white/50 cursor-pointer"
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            handleInsertLink()
          }}
          title="Insert link"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[var(--border-card)] mx-0.5" />

        {/* Block Quick-Inserters */}
        <button
          type="button"
          onClick={() =>
            focusedBlockId
              ? updateSingleBlock(focusedBlockId, { type: 'heading1' })
              : insertBlockAfter(null, createEmptyBlock('heading1'))
          }
          title="Heading 1"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            focusedBlockId
              ? updateSingleBlock(focusedBlockId, { type: 'heading2' })
              : insertBlockAfter(null, createEmptyBlock('heading2'))
          }
          title="Heading 2"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('bullet'))
          }
          title="Bullet list"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('numbered'))
          }
          title="Numbered list"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('todo'))
          }
          title="Checklist"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('quote'))
          }
          title="Quote"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('code'))
          }
          title="Code block"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('divider'))
          }
          title="Divider"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('table'), false)
          }
          title="Insert Table"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => imageUploadRef.current?.click()}
          title="Insert Image"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            insertBlockAfter(focusedBlockId, createEmptyBlock('sketch'), false)
          }
          title="Insert Sketch Canvas"
          className="p-1.5 rounded hover:bg-[var(--bg-card)] cursor-pointer"
        >
          <PenTool className="w-3.5 h-3.5" />
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <select
            value={page.backgroundStyle}
            onChange={(e) =>
              onUpdatePage({
                backgroundStyle: e.target.value as NoteBackgroundStyle,
              })
            }
            aria-label="Page background style"
            className="px-2 py-0.5 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-semibold"
          >
            <option value="plain">Plain Paper</option>
            <option value="lined">Lined Paper</option>
            <option value="grid">Grid Paper</option>
            <option value="dotted">Dotted Paper</option>
          </select>
        </div>
      </div>

      {/* Main Editable Sheet Body */}
      <div className={`flex-1 p-4 sm:p-6 space-y-4 ${backgroundClass}`}>
        {/* Title + Emoji + Metadata Row */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5 relative">
            <button
              type="button"
              onClick={() => setEmojiMenuOpen((v) => !v)}
              aria-label="Change page icon"
              className="w-10 h-10 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center justify-center text-2xl shrink-0 cursor-pointer hover:scale-105 transition-transform"
            >
              {page.emoji}
            </button>
            {emojiMenuOpen && (
              <div className="absolute left-0 top-12 z-40 bujo-card p-2 shadow-xl grid grid-cols-10 gap-1 w-64">
                {EMOJI_CHOICES.map((em, i) => (
                  <button
                    key={`${em}-${i}`}
                    type="button"
                    onClick={() => {
                      onUpdatePage({ emoji: em })
                      setEmojiMenuOpen(false)
                    }}
                    className="w-6 h-6 rounded hover:bg-[var(--bg-subtle)] flex items-center justify-center text-sm cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              value={page.title}
              onChange={(e) => onUpdatePage({ title: e.target.value })}
              placeholder="Untitled page..."
              aria-label="Note page title"
              className="flex-1 min-w-0 text-xl sm:text-2xl font-bold bg-transparent border-0 focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50"
            />
          </div>

          {/* Tags + Linked Habit */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <div className="flex items-center gap-1 flex-wrap">
              <Tag className="w-3 h-3 text-[var(--text-muted)]" />
              {page.tags.map((t) => (
                <span
                  key={t}
                  className="px-2 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold inline-flex items-center gap-1"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePage({
                        tags: page.tags.filter((x) => x !== t),
                      })
                    }
                    aria-label={`Remove tag ${t}`}
                    className="cursor-pointer hover:opacity-70"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && tagDraft.trim()) {
                    e.preventDefault()
                    const clean = tagDraft.trim().replace(/^#/, '').toLowerCase()
                    if (clean && !page.tags.includes(clean)) {
                      onUpdatePage({ tags: [...page.tags, clean] })
                    }
                    setTagDraft('')
                  }
                }}
                placeholder="+ add tag"
                aria-label="Add tag"
                className="w-20 bg-transparent text-[11px] border-b border-dashed border-[var(--border-card)] focus:outline-none"
              />
            </div>

            <span className="text-[var(--border-card)]">·</span>

            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">Link habit:</span>
              <select
                value={page.linkedHabitId ?? ''}
                onChange={(e) =>
                  onUpdatePage({ linkedHabitId: e.target.value || null })
                }
                aria-label="Link note to habit"
                className="px-2 py-0.5 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
              >
                <option value="">None</option>
                {activeHabits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.emoji} {h.name}
                  </option>
                ))}
              </select>
              {linkedHabit && onJumpToHabitTab && (
                <button
                  type="button"
                  onClick={onJumpToHabitTab}
                  className="text-[10px] font-bold text-[var(--title-green)] underline cursor-pointer"
                >
                  Open habit
                </button>
              )}
            </div>

            {(linkedTasks.length > 0 || linkedGoals.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {linkedGoals.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={onJumpToGoalsTab}
                    className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-semibold cursor-pointer hover:opacity-80"
                  >
                    🎯 {g.title}
                  </button>
                ))}
                {linkedTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={onJumpToGoalsTab}
                    className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-semibold cursor-pointer hover:opacity-80"
                  >
                    {t.status === 'done' ? '✓ ' : '📌 '}
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Blocks List */}
        <div className="space-y-1.5 relative">
          {page.blocks.map((block, bIdx) => {
            const isSlashOpen = slashState?.blockId === block.id

            return (
              <div key={block.id} className="group relative">
                {block.type === 'divider' && (
                  <div className="py-2 flex items-center gap-2">
                    <hr className="flex-1 border-[var(--border-card)]" />
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      className="opacity-0 group-hover:opacity-100 text-[10px] text-rose-500 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {block.type === 'image' && (
                  <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2 space-y-1.5">
                    {block.mediaDataUrl && (
                      <img
                        src={block.mediaDataUrl}
                        alt={block.caption || 'Inserted note image'}
                        className="max-h-80 rounded-lg mx-auto object-contain"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={block.caption ?? ''}
                        onChange={(e) =>
                          updateSingleBlock(block.id, { caption: e.target.value })
                        }
                        placeholder="Add image caption..."
                        className="flex-1 bg-transparent text-[11px] text-[var(--text-muted)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => deleteBlock(block.id)}
                        className="text-rose-500 text-xs cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                {block.type === 'sketch' && (
                  <SketchBlock
                    dataUrl={block.mediaDataUrl}
                    onChange={(nextUrl) =>
                      updateSingleBlock(block.id, { mediaDataUrl: nextUrl })
                    }
                    onDeleteBlock={() => deleteBlock(block.id)}
                  />
                )}

                {block.type === 'table' && block.tableData && (
                  <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2 space-y-1.5 overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <tbody>
                        {block.tableData.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`border border-[var(--border-cell)] p-1 ${
                                  rIdx === 0 ? 'bg-[var(--bg-subtle)] font-bold' : ''
                                }`}
                              >
                                <input
                                  type="text"
                                  value={cell}
                                  onChange={(e) => {
                                    const nextTable = block.tableData!.map((r, ri) =>
                                      ri === rIdx
                                        ? r.map((c, ci) =>
                                            ci === cIdx ? e.target.value : c,
                                          )
                                        : r,
                                    )
                                    updateSingleBlock(block.id, {
                                      tableData: nextTable,
                                    })
                                  }}
                                  className="w-full bg-transparent focus:outline-none px-1"
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="flex items-center gap-2 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          const cols = block.tableData![0]?.length || 3
                          updateSingleBlock(block.id, {
                            tableData: [
                              ...block.tableData!,
                              Array.from({ length: cols }, () => ''),
                            ],
                          })
                        }}
                        className="px-2 py-0.5 rounded border border-[var(--border-card)] cursor-pointer"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSingleBlock(block.id, {
                            tableData: block.tableData!.map((r, ri) => [
                              ...r,
                              ri === 0 ? `Col ${r.length + 1}` : '',
                            ]),
                          })
                        }
                        className="px-2 py-0.5 rounded border border-[var(--border-card)] cursor-pointer"
                      >
                        + Col
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlock(block.id)}
                        className="ml-auto text-rose-500 cursor-pointer"
                      >
                        Delete table
                      </button>
                    </div>
                  </div>
                )}

                {block.type === 'code' && (
                  <div className="rounded-xl border border-[var(--border-card)] bg-[#1B1B22] text-emerald-300 p-3 font-mono text-xs relative">
                    <textarea
                      value={block.content}
                      rows={Math.max(2, block.content.split('\n').length)}
                      onFocus={() => setFocusedBlockId(block.id)}
                      onChange={(e) =>
                        updateSingleBlock(block.id, { content: e.target.value })
                      }
                      placeholder="// Write code snippet..."
                      className="w-full bg-transparent resize-none focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      className="absolute top-2 right-2 text-[10px] text-rose-300 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {block.type !== 'divider' &&
                  block.type !== 'image' &&
                  block.type !== 'sketch' &&
                  block.type !== 'table' &&
                  block.type !== 'code' && (
                    <div
                      className={`flex items-start gap-2 rounded-lg px-1.5 py-0.5 ${
                        block.type === 'quote'
                          ? 'border-l-4 border-[var(--accent-primary)] bg-[var(--bg-subtle)]/70 pl-3 py-1.5 italic'
                          : ''
                      }`}
                    >
                      {block.type === 'bullet' && (
                        <span className="mt-1 text-sm font-bold text-[var(--accent-primary)] select-none">
                          •
                        </span>
                      )}
                      {block.type === 'numbered' && (
                        <span className="mt-0.5 text-xs font-bold text-[var(--text-muted)] tabular-nums select-none min-w-[16px]">
                          {numberedByBlockId[block.id] ?? 1}.
                        </span>
                      )}
                      {block.type === 'todo' && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={Boolean(block.checked)}
                          onClick={() =>
                            updateSingleBlock(block.id, {
                              checked: !block.checked,
                            })
                          }
                          style={{
                            borderColor: 'var(--accent-primary)',
                            backgroundColor: block.checked
                              ? 'var(--accent-primary)'
                              : 'var(--bg-card)',
                          }}
                          className="mt-1 w-4 h-4 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {block.checked && (
                            <Check className="w-3 h-3 text-white" strokeWidth={3} />
                          )}
                        </button>
                      )}

                      <RichEditableBlock
                        block={block}
                        placeholder={
                          bIdx === 0
                            ? "Type '/' for slash commands, or start writing..."
                            : "Type '/' for blocks..."
                        }
                        className={`flex-1 min-w-0 py-0.5 ${
                          block.type === 'heading1'
                            ? 'text-xl font-bold'
                            : block.type === 'heading2'
                              ? 'text-lg font-bold'
                              : block.type === 'heading3'
                                ? 'text-base font-semibold'
                                : 'text-sm leading-relaxed'
                        } ${block.type === 'todo' && block.checked ? 'line-through opacity-55' : ''}`}
                        onFocusBlock={() => setFocusedBlockId(block.id)}
                        onChangeHtml={(html) => {
                          updateSingleBlock(block.id, { content: html })
                          const plain = stripHtmlToText(html)
                          if (plain.startsWith('/')) {
                            setSlashState({
                              blockId: block.id,
                              query: plain.slice(1),
                              index: 0,
                            })
                          } else if (slashState?.blockId === block.id) {
                            setSlashState(null)
                          }
                        }}
                        onKeyDown={(e) => {
                          if (isSlashOpen && filteredSlashItems.length > 0) {
                            if (e.key === 'ArrowDown') {
                              e.preventDefault()
                              setSlashState((s) =>
                                s
                                  ? {
                                      ...s,
                                      index:
                                        (s.index + 1) % filteredSlashItems.length,
                                    }
                                  : null,
                              )
                              return
                            }
                            if (e.key === 'ArrowUp') {
                              e.preventDefault()
                              setSlashState((s) =>
                                s
                                  ? {
                                      ...s,
                                      index:
                                        (s.index - 1 + filteredSlashItems.length) %
                                        filteredSlashItems.length,
                                    }
                                  : null,
                              )
                              return
                            }
                            if (e.key === 'Enter' || e.key === 'Tab') {
                              e.preventDefault()
                              const item =
                                filteredSlashItems[slashState.index] ??
                                filteredSlashItems[0]
                              if (item) applySlashCommand(block.id, item.type)
                              return
                            }
                            if (e.key === 'Escape') {
                              setSlashState(null)
                              return
                            }
                          }

                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault()
                            const nextType: NoteBlockType =
                              block.type === 'bullet' ||
                              block.type === 'numbered' ||
                              block.type === 'todo'
                                ? block.type
                                : 'paragraph'
                            insertBlockAfter(block.id, createEmptyBlock(nextType))
                          } else if (
                            e.key === 'Backspace' &&
                            stripHtmlToText(block.content) === ''
                          ) {
                            if (block.type !== 'paragraph') {
                              e.preventDefault()
                              updateSingleBlock(block.id, { type: 'paragraph' })
                            } else if (page.blocks.length > 1) {
                              e.preventDefault()
                              deleteBlock(block.id)
                            }
                          }
                        }}
                      />
                    </div>
                  )}

                {/* Notion-style "/" Slash Command Popover */}
                {isSlashOpen && (
                  <div
                    className="no-print absolute left-6 top-8 z-40 w-64 bujo-card p-1.5 shadow-xl max-h-64 overflow-y-auto"
                    role="listbox"
                    aria-label="Insert block slash commands"
                  >
                    <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                      Insert Block
                    </div>
                    {filteredSlashItems.length === 0 ? (
                      <div className="px-2 py-2 text-xs text-[var(--text-muted)]">
                        No matching block
                      </div>
                    ) : (
                      filteredSlashItems.map((item, idx) => (
                        <button
                          key={item.type}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            applySlashCommand(block.id, item.type)
                          }}
                          className={`w-full px-2 py-1.5 rounded-lg text-left flex items-center gap-2.5 text-xs cursor-pointer ${
                            idx === slashState.index
                              ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                              : 'hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] flex items-center justify-center shrink-0">
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold leading-tight">
                              {item.label}
                            </div>
                            <div className="text-[10px] opacity-75 truncate">
                              {item.hint}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          })}

          <button
            type="button"
            onClick={() =>
              insertBlockAfter(
                page.blocks[page.blocks.length - 1]?.id ?? null,
                createEmptyBlock('paragraph'),
              )
            }
            className="no-print mt-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add block (or type &ldquo;/&rdquo;)
          </button>
        </div>
      </div>

      {/* Footer Metadata: Created, Last Edited, Word & Character Count */}
      <div className="px-4 py-2 border-t border-[var(--border-card)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <span>
            Created: {new Date(page.createdAt).toLocaleDateString()}
          </span>
          <span>
            Edited: {new Date(page.updatedAt).toLocaleString()}
          </span>
        </div>
        <div className="font-semibold tabular-nums">
          {stats.words} words · {stats.characters} chars
        </div>
      </div>
    </div>
  )
}
