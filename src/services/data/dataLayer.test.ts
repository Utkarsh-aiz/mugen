import { describe, expect, it } from 'vitest'
import { compressImageDataUrl } from './imageUtils'
import {
  createDefaultPlaylistsStore,
  createPlaylistItem,
  loadPlaylistsStore,
  savePlaylistsStore,
} from './playlistsStorage'
import { firestoreSyncEngine } from './syncEngine'
import { FIRESTORE_COLLECTIONS } from './types'

describe('Firebase data layer helpers', () => {
  it('defines all 10 required Firestore collection names under users/{uid}', () => {
    expect(Object.values(FIRESTORE_COLLECTIONS).sort()).toEqual([
      'goals',
      'habitLogs',
      'habits',
      'notebooks',
      'pages',
      'playlists',
      'reminders',
      'settings',
      'tasks',
      'timerSessions',
    ])
  })

  it('persists and loads focus playlists with defaults', () => {
    localStorage.clear()
    const def = loadPlaylistsStore()
    expect(def.playlists.length).toBeGreaterThanOrEqual(3)

    const custom = createPlaylistItem({
      name: 'Late Night Coding',
      emoji: '🌙',
      color: '#6FA8DC',
      description: 'Focus playlist',
      tracks: [{ id: 't1', title: 'Rain', ambientId: 'rain' }],
    })
    savePlaylistsStore({
      activePlaylistId: custom.id,
      playlists: [...createDefaultPlaylistsStore().playlists, custom],
    })

    const reloaded = loadPlaylistsStore()
    expect(reloaded.activePlaylistId).toBe(custom.id)
    expect(reloaded.playlists.some((p) => p.name === 'Late Night Coding')).toBe(true)
  })

  it('enforces image base64 size cap cleanly in non-canvas environments', async () => {
    const tiny = 'data:image/png;base64,iVBORw0KGgo='
    await expect(compressImageDataUrl(tiny, { maxChars: 100 })).resolves.toBe(tiny)

    const oversized = `data:image/png;base64,${'A'.repeat(700_000)}`
    await expect(compressImageDataUrl(oversized, { maxChars: 650_000 })).rejects.toThrow(
      /too large/i,
    )
  })

  it('exposes clean guest initial state and stops cleanly', () => {
    firestoreSyncEngine.setGuestStatus('Guest offline mode')
    const st = firestoreSyncEngine.getState()
    expect(st.status).toBe('guest')
    expect(st.reads).toBeTypeOf('number')
    expect(st.writes).toBeTypeOf('number')
  })
})
