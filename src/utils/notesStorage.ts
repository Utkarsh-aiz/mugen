import type {
  NoteBlock,
  NoteBlockType,
  NotePage,
  Notebook,
  NoteSection,
  NotesStore,
} from '../types/notes'
import { getTodayParts } from './calendar'

import { editionStorageKey } from '../config/edition'

const NOTES_STORAGE_KEY = editionStorageKey('htp_notes_v1')

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function createEmptyBlock(
  type: NoteBlockType = 'paragraph',
  content = '',
): NoteBlock {
  if (type === 'table') {
    return {
      id: createId('blk'),
      type: 'table',
      content: '',
      tableData: [
        ['Column 1', 'Column 2', 'Column 3'],
        ['', '', ''],
        ['', '', ''],
      ],
    }
  }
  return {
    id: createId('blk'),
    type,
    content,
    checked: type === 'todo' ? false : undefined,
  }
}

export function stripHtmlToText(html: string): string {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

export function computePageStats(blocks: NoteBlock[]): {
  words: number
  characters: number
  plainText: string
} {
  const parts: string[] = []
  for (const b of blocks) {
    if (b.type === 'table' && b.tableData) {
      for (const row of b.tableData) {
        parts.push(row.join(' '))
      }
    } else if (b.type !== 'divider') {
      const txt = stripHtmlToText(b.content)
      if (txt) parts.push(txt)
    }
  }
  const plainText = parts.join(' ').replace(/\s+/g, ' ').trim()
  const words = plainText ? plainText.split(/\s+/).length : 0
  return { words, characters: plainText.length, plainText }
}

export function pageToMarkdown(page: NotePage): string {
  const lines: string[] = [`# ${page.emoji} ${page.title || 'Untitled Note'}`, '']
  if (page.tags.length > 0) {
    lines.push(`Tags: ${page.tags.map((t) => `#${t}`).join(' ')}`, '')
  }

  let numberedCounter = 1
  for (const b of page.blocks) {
    const txt = stripHtmlToText(b.content)
    switch (b.type) {
      case 'heading1':
        numberedCounter = 1
        lines.push(`# ${txt}`)
        break
      case 'heading2':
        numberedCounter = 1
        lines.push(`## ${txt}`)
        break
      case 'heading3':
        numberedCounter = 1
        lines.push(`### ${txt}`)
        break
      case 'bullet':
        numberedCounter = 1
        lines.push(`- ${txt}`)
        break
      case 'numbered':
        lines.push(`${numberedCounter}. ${txt}`)
        numberedCounter += 1
        break
      case 'todo':
        numberedCounter = 1
        lines.push(`- [${b.checked ? 'x' : ' '}] ${txt}`)
        break
      case 'quote':
        numberedCounter = 1
        lines.push(`> ${txt}`)
        break
      case 'code':
        numberedCounter = 1
        lines.push('```', b.content, '```')
        break
      case 'divider':
        numberedCounter = 1
        lines.push('---')
        break
      case 'table':
        numberedCounter = 1
        if (b.tableData && b.tableData.length > 0) {
          const [head, ...rest] = b.tableData
          lines.push(`| ${head.join(' | ')} |`)
          lines.push(`| ${head.map(() => '---').join(' | ')} |`)
          for (const r of rest) {
            lines.push(`| ${r.join(' | ')} |`)
          }
        }
        break
      case 'image':
        numberedCounter = 1
        lines.push(`![${b.caption || 'image'}](${b.mediaDataUrl || ''})`)
        break
      case 'sketch':
        numberedCounter = 1
        lines.push(`![Sketch](${b.mediaDataUrl || ''})`)
        break
      default:
        numberedCounter = 1
        lines.push(txt)
    }
    lines.push('')
  }
  return lines.join('\n').trim() + '\n'
}

export function markdownToBlocks(
  rawMd: string,
): { title: string; blocks: NoteBlock[] } {
  const lines = rawMd.replace(/\r\n/g, '\n').split('\n')
  let title = 'Imported Note'
  let titleConsumed = false
  const blocks: NoteBlock[] = []
  let inCode = false
  let codeLines: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        inCode = true
        codeLines = []
      } else {
        inCode = false
        blocks.push(createEmptyBlock('code', codeLines.join('\n')))
      }
      continue
    }
    if (inCode) {
      codeLines.push(line)
      continue
    }

    const trimmed = line.trim()
    if (!trimmed) continue

    if (!titleConsumed && trimmed.startsWith('# ')) {
      title = trimmed.slice(2).trim() || 'Imported Note'
      titleConsumed = true
      continue
    }

    if (trimmed === '---' || trimmed === '***') {
      blocks.push(createEmptyBlock('divider'))
    } else if (trimmed.startsWith('### ')) {
      blocks.push(createEmptyBlock('heading3', trimmed.slice(4)))
    } else if (trimmed.startsWith('## ')) {
      blocks.push(createEmptyBlock('heading2', trimmed.slice(3)))
    } else if (trimmed.startsWith('# ')) {
      blocks.push(createEmptyBlock('heading1', trimmed.slice(2)))
    } else if (/^- \[(x|X| )\] /.test(trimmed)) {
      const checked = /^- \[(x|X)\] /.test(trimmed)
      const blk = createEmptyBlock('todo', trimmed.slice(6))
      blk.checked = checked
      blocks.push(blk)
    } else if (/^[-*] /.test(trimmed)) {
      blocks.push(createEmptyBlock('bullet', trimmed.slice(2)))
    } else if (/^\d+\. /.test(trimmed)) {
      blocks.push(createEmptyBlock('numbered', trimmed.replace(/^\d+\. /, '')))
    } else if (trimmed.startsWith('> ')) {
      blocks.push(createEmptyBlock('quote', trimmed.slice(2)))
    } else {
      blocks.push(createEmptyBlock('paragraph', trimmed))
    }
  }

  if (blocks.length === 0) {
    blocks.push(createEmptyBlock('paragraph', ''))
  }

  return { title, blocks }
}

export function createSeedNotesStore(): NotesStore {
  const now = new Date().toISOString()
  const { dateKey } = getTodayParts()

  const nb1: Notebook = {
    id: 'nb-wellness',
    title: 'Wellness & Journal',
    emoji: '🌸',
    color: '#F29BB5',
    coverStyle: 'dots',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }
  const nb2: Notebook = {
    id: 'nb-projects',
    title: 'Projects & Learning',
    emoji: '💻',
    color: '#6FA8DC',
    coverStyle: 'stripes',
    order: 1,
    createdAt: now,
    updatedAt: now,
  }

  const sec1: NoteSection = {
    id: 'sec-daily',
    notebookId: nb1.id,
    title: 'Daily Reflections',
    color: '#F4A261',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }
  const sec2: NoteSection = {
    id: 'sec-ideas',
    notebookId: nb2.id,
    title: 'Study & Build',
    color: '#9B8AE6',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }

  const page1: NotePage = {
    id: 'pg-welcome',
    notebookId: nb1.id,
    sectionId: sec1.id,
    title: 'Daily Journal — Quick Guide',
    emoji: '📝',
    coverColor: '#F29BB5',
    backgroundStyle: 'lined',
    tags: ['journal', 'guide'],
    pinned: true,
    linkedHabitId: 'h-10',
    journalDate: dateKey,
    order: 0,
    createdAt: now,
    updatedAt: now,
    blocks: [
      createEmptyBlock('heading2', 'Welcome to your OneNote + Notion workspace!'),
      createEmptyBlock(
        'paragraph',
        'Type <b>/</b> inside any line to insert headings, checklists, tables, code blocks, images, or a freehand sketch canvas.',
      ),
      {
        ...createEmptyBlock('todo', 'Try typing "/" on a new line below'),
        checked: false,
      },
      {
        ...createEmptyBlock('todo', 'Link a note to any habit from the page header'),
        checked: true,
      },
      createEmptyBlock(
        'quote',
        'Small daily reflections turn habits into lasting clarity.',
      ),
    ],
  }

  const page2: NotePage = {
    id: 'pg-morning',
    notebookId: nb1.id,
    sectionId: sec1.id,
    title: 'Morning Sunlight & Energy Notes',
    emoji: '☀️',
    coverColor: '#F2C94C',
    backgroundStyle: 'dotted',
    tags: ['morning', 'energy'],
    pinned: false,
    linkedHabitId: 'h-3',
    order: 1,
    createdAt: now,
    updatedAt: now,
    blocks: [
      createEmptyBlock('heading2', 'What works best before 9 AM'),
      createEmptyBlock('bullet', '10 minutes outside sunlight right after waking up'),
      createEmptyBlock('bullet', '500ml water before first coffee at noon'),
      createEmptyBlock('divider'),
      createEmptyBlock('table'),
    ],
  }

  const page3: NotePage = {
    id: 'pg-reading',
    notebookId: nb2.id,
    sectionId: sec2.id,
    title: 'Atomic Habits — Key Takeaways',
    emoji: '📖',
    coverColor: '#6FA8DC',
    backgroundStyle: 'grid',
    tags: ['reading', 'books'],
    pinned: true,
    linkedHabitId: 'h-5',
    order: 0,
    createdAt: now,
    updatedAt: now,
    blocks: [
      createEmptyBlock('heading2', 'Four Laws of Behavior Change'),
      createEmptyBlock('numbered', 'Make it obvious'),
      createEmptyBlock('numbered', 'Make it attractive'),
      createEmptyBlock('numbered', 'Make it easy'),
      createEmptyBlock('numbered', 'Make it satisfying'),
      createEmptyBlock(
        'code',
        '// Habit stacking formula:\nAfter [CURRENT HABIT], I will [NEW HABIT].',
      ),
    ],
  }

  return {
    notebooks: [nb1, nb2],
    sections: [sec1, sec2],
    pages: [page1, page2, page3],
    activePageId: page1.id,
  }
}

export function loadNotesStore(): NotesStore {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY)
    if (!raw) {
      const seed = createSeedNotesStore()
      saveNotesStore(seed)
      return seed
    }
    const parsed = JSON.parse(raw) as NotesStore
    if (!Array.isArray(parsed.notebooks) || !Array.isArray(parsed.pages)) {
      const seed = createSeedNotesStore()
      saveNotesStore(seed)
      return seed
    }
    return parsed
  } catch {
    return createSeedNotesStore()
  }
}

export function saveNotesStore(store: NotesStore): void {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors gracefully
  }
}
