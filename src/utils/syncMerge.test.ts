import { describe, expect, it } from 'vitest'
import type { SyncBundle } from '../types/habit'
import { parseFirebaseConfigText, parsePairInput } from './googleSync'
import { createBlankMonthData, DEFAULT_SETTINGS } from './sampleData'
import { mergeSyncBundles } from './syncMerge'
import { DEFAULT_FOCUS_CATEGORIES, DEFAULT_TIMER_SETTINGS, createIdleActiveTimer } from './timerStorage'

describe('mergeSyncBundles for PC <-> Mobile sync', () => {
  it('prefers real user data over untouched sample data even if sample is newer', () => {
    const pcReal: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-17T10:00:00.000Z',
      isSample: false,
      settings: { ...DEFAULT_SETTINGS, userName: 'Ava PC' },
      settingsUpdatedAt: '2026-12-17T10:00:00.000Z',
      months: {
        '2026-12': {
          ...createBlankMonthData('2026-12'),
          entries: { 'h-1': { 1: 'done' } },
          updatedAt: '2026-12-17T10:00:00.000Z',
        },
      },
    }

    const freshPhoneSample: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-17T12:00:00.000Z',
      isSample: true,
      settings: DEFAULT_SETTINGS,
      settingsUpdatedAt: '2026-12-17T12:00:00.000Z',
      months: {
        '2026-12': {
          ...createBlankMonthData('2026-12'),
          updatedAt: '2026-12-17T12:00:00.000Z',
        },
      },
    }

    const { merged, changedLocal, changedRemote } = mergeSyncBundles(
      freshPhoneSample,
      pcReal,
    )
    expect(changedLocal).toBe(true)
    expect(changedRemote).toBe(false)
    expect(merged.settings.userName).toBe('Ava PC')
    expect(merged.months['2026-12'].entries['h-1']?.[1]).toBe('done')
    expect(merged.isSample).toBe(false)
  })

  it('unions disjoint months across PC and mobile and picks newer per-month updates', () => {
    const localMobile: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-17T11:00:00.000Z',
      isSample: false,
      settings: DEFAULT_SETTINGS,
      settingsUpdatedAt: '2026-12-17T09:00:00.000Z',
      months: {
        '2026-12': {
          ...createBlankMonthData('2026-12'),
          entries: { 'h-1': { 5: 'done' } },
          updatedAt: '2026-12-17T11:00:00.000Z',
        },
      },
      visionImages: { '2026-12': 'data:image/jpeg;base64,mobile' },
    }

    const remotePc: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-17T10:30:00.000Z',
      isSample: false,
      settings: { ...DEFAULT_SETTINGS, theme: 'dark' },
      settingsUpdatedAt: '2026-12-17T10:30:00.000Z',
      months: {
        '2026-11': {
          ...createBlankMonthData('2026-11'),
          entries: { 'h-2': { 3: 'done' } },
          updatedAt: '2026-11-30T20:00:00.000Z',
        },
        '2026-12': {
          ...createBlankMonthData('2026-12'),
          entries: { 'h-1': { 5: 'empty' } },
          updatedAt: '2026-12-17T10:00:00.000Z',
        },
      },
      visionImages: { '2026-11': 'data:image/jpeg;base64,pc' },
    }

    const { merged, changedLocal, changedRemote } = mergeSyncBundles(
      localMobile,
      remotePc,
    )
    expect(changedLocal).toBe(true)
    expect(changedRemote).toBe(true)
    expect(merged.settings.theme).toBe('dark')
    expect(merged.months['2026-11'].entries['h-2']?.[3]).toBe('done')
    expect(merged.months['2026-12'].entries['h-1']?.[5]).toBe('done')
    expect(merged.visionImages?.['2026-11']).toBe('data:image/jpeg;base64,pc')
    expect(merged.visionImages?.['2026-12']).toBe('data:image/jpeg;base64,mobile')
  })

  it('parses Firebase JS config snippet or JSON cleanly', () => {
    const snippet = `
      const firebaseConfig = {
        apiKey: "AIzaSyTest123",
        authDomain: "habit-pro.firebaseapp.com",
        projectId: "habit-pro",
        appId: "1:123:web:abc"
      };
    `
    const parsed = parseFirebaseConfigText(snippet)
    expect(parsed).toEqual({
      apiKey: 'AIzaSyTest123',
      authDomain: 'habit-pro.firebaseapp.com',
      projectId: 'habit-pro',
      storageBucket: undefined,
      messagingSenderId: undefined,
      appId: '1:123:web:abc',
    })
  })

  it('parses QR pair links and merges Notes pages + Focus Timer sessions deterministically', () => {
    expect(parsePairInput('http://192.168.1.9:4173/?pair=habit-sbl8')).toEqual({
      url: 'http://192.168.1.9:4173',
      code: 'habit-sbl8',
    })

    const local: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-18T05:00:00.000Z',
      isSample: false,
      settings: DEFAULT_SETTINGS,
      settingsUpdatedAt: '2026-12-18T05:00:00.000Z',
      months: { '2026-12': createBlankMonthData('2026-12') },
      notes: {
        notebooks: [],
        sections: [],
        pages: [
          {
            id: 'pg-a',
            notebookId: 'nb-1',
            sectionId: null,
            title: 'Local Draft',
            emoji: '📝',
            coverColor: '#F29BB5',
            backgroundStyle: 'plain',
            tags: [],
            pinned: false,
            blocks: [],
            order: 0,
            createdAt: '2026-12-18T04:00:00.000Z',
            updatedAt: '2026-12-18T04:00:00.000Z',
          },
        ],
        activePageId: 'pg-a',
      },
      timer: {
        settings: DEFAULT_TIMER_SETTINGS,
        active: createIdleActiveTimer('pomodoro', DEFAULT_TIMER_SETTINGS),
        categories: DEFAULT_FOCUS_CATEGORIES,
        sessions: [
          {
            id: 's-pc',
            dateKey: '2026-12-18',
            startedAtIso: '2026-12-18T04:00:00.000Z',
            endedAtIso: '2026-12-18T04:25:00.000Z',
            durationSec: 1500,
            plannedSec: 1500,
            mode: 'pomodoro',
            categoryId: 'cat-coding',
            taskLabel: 'PC sprint',
            completed: true,
          },
        ],
      },
    }

    const remote: SyncBundle = {
      ...local,
      notes: {
        notebooks: [],
        sections: [],
        pages: [
          {
            ...local.notes!.pages[0],
            title: 'Edited on Phone',
            updatedAt: '2026-12-18T05:05:00.000Z',
          },
        ],
        activePageId: 'pg-a',
      },
      timer: {
        ...local.timer!,
        sessions: [
          {
            id: 's-phone',
            dateKey: '2026-12-18',
            startedAtIso: '2026-12-18T04:40:00.000Z',
            endedAtIso: '2026-12-18T05:05:00.000Z',
            durationSec: 1500,
            plannedSec: 1500,
            mode: 'pomodoro',
            categoryId: 'cat-study',
            taskLabel: 'Phone sprint',
            completed: true,
          },
        ],
      },
    }

    const res = mergeSyncBundles(local, remote)
    expect(res.changedLocal).toBe(true)
    expect(res.changedRemote).toBe(true)
    expect(res.merged.notes?.pages[0].title).toBe('Edited on Phone')
    expect(res.merged.timer?.sessions.map((s) => s.id)).toEqual(['s-phone', 's-pc'])
  })
})
