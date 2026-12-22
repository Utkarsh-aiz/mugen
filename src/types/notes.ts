export type NoteBlockType =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bullet'
  | 'numbered'
  | 'todo'
  | 'quote'
  | 'code'
  | 'divider'
  | 'table'
  | 'image'
  | 'sketch'

export type NoteBackgroundStyle = 'plain' | 'lined' | 'grid' | 'dotted'

export type NotebookCoverStyle = 'solid' | 'stripes' | 'dots' | 'waves'

export interface NoteBlock {
  id: string
  type: NoteBlockType
  /** HTML string for rich-text blocks or plain text for code */
  content: string
  /** For 'todo' blocks */
  checked?: boolean
  /** For 'table' blocks: 2D array of cell strings */
  tableData?: string[][]
  /** For 'image' or 'sketch' blocks: base64/dataURL */
  mediaDataUrl?: string
  /** Optional caption for image/sketch */
  caption?: string
}

export interface Notebook {
  id: string
  title: string
  emoji: string
  color: string
  coverStyle: NotebookCoverStyle
  order: number
  archived?: boolean
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface NoteSection {
  id: string
  notebookId: string
  title: string
  color: string
  order: number
  archived?: boolean
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface NotePage {
  id: string
  notebookId: string
  sectionId: string | null
  title: string
  emoji: string
  coverColor: string
  backgroundStyle: NoteBackgroundStyle
  tags: string[]
  pinned: boolean
  archived?: boolean
  deletedAt?: string | null
  /** Optional linked DailyHabit id from Habit Tracker */
  linkedHabitId?: string | null
  /** Optional YYYY-MM-DD when created via Daily Journal / Calendar */
  journalDate?: string | null
  blocks: NoteBlock[]
  order: number
  createdAt: string
  updatedAt: string
}

export interface NotesStore {
  notebooks: Notebook[]
  sections: NoteSection[]
  pages: NotePage[]
  activePageId: string | null
}
