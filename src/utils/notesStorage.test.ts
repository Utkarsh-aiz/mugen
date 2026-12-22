import { describe, expect, it } from 'vitest'
import type { NotePage } from '../types/notes'
import {
  computePageStats,
  createEmptyBlock,
  markdownToBlocks,
  pageToMarkdown,
} from './notesStorage'

describe('notesStorage utilities', () => {
  it('computes accurate word and character counts across blocks and tables', () => {
    const blocks = [
      createEmptyBlock('heading1', 'Morning Ideas'),
      createEmptyBlock('paragraph', '<b>Drink water</b> &amp; stretch'),
      {
        ...createEmptyBlock('table'),
        tableData: [
          ['Habit', 'Goal'],
          ['Walk', '30m'],
        ],
      },
      createEmptyBlock('divider'),
    ]

    const stats = computePageStats(blocks)
    expect(stats.words).toBe(10) // Morning Ideas Drink water & stretch Habit Goal Walk 30m
    expect(stats.characters).toBe(stats.plainText.length)
  })

  it('round-trips a note page cleanly to and from Markdown', () => {
    const page: NotePage = {
      id: 'p-1',
      notebookId: 'nb-1',
      sectionId: null,
      title: 'Deep Focus Notes',
      emoji: '🧠',
      coverColor: '#FBE4EC',
      backgroundStyle: 'dotted',
      tags: ['focus', 'study'],
      pinned: true,
      order: 0,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T11:00:00.000Z',
      blocks: [
        createEmptyBlock('heading2', 'Goals'),
        createEmptyBlock('bullet', 'Ship release'),
        { ...createEmptyBlock('todo', 'Run tests'), checked: true },
        createEmptyBlock('code', 'const ok = true'),
      ],
    }

    const md = pageToMarkdown(page)
    expect(md).toContain('# 🧠 Deep Focus Notes')
    expect(md).toContain('## Goals')
    expect(md).toContain('- [x] Run tests')
    expect(md).toContain('```')

    const parsed = markdownToBlocks(md)
    expect(parsed.title).toContain('Deep Focus Notes')
    expect(parsed.blocks.some((b) => b.type === 'heading2')).toBe(true)
    expect(parsed.blocks.some((b) => b.type === 'todo' && b.checked === true)).toBe(true)
    expect(parsed.blocks.some((b) => b.type === 'code' && b.content.includes('const ok = true'))).toBe(true)
  })
})
