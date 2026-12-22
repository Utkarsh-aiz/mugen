import type { FocusPlaylist, PlaylistsStore } from './types'

import { editionStorageKey } from '../../config/edition'

export const PLAYLISTS_STORAGE_KEY = editionStorageKey('mugen_playlists_v1')

export function createDefaultPlaylistsStore(nowIso = new Date().toISOString()): PlaylistsStore {
  return {
    activePlaylistId: 'pl-lofi-desk',
    playlists: [
      {
        id: 'pl-lofi-desk',
        name: 'Cozy Lo-Fi Study Desk',
        emoji: '🎧',
        color: '#9B8AE6',
        description: 'Warm ambient chords paired with gentle desk texture.',
        tracks: [
          {
            id: 'tr-1',
            title: 'Warm Lo-Fi Loop',
            artist: 'MUGEN Built-in',
            ambientId: 'lofi',
            durationLabel: 'Endless',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'pl-rain-focus',
        name: 'Rainy Window Deep Focus',
        emoji: '🌧️',
        color: '#6FA8DC',
        description: 'Steady rainfall + soft masking noise for deep work blocks.',
        tracks: [
          {
            id: 'tr-2',
            title: 'Steady Rain',
            artist: 'MUGEN Built-in',
            ambientId: 'rain',
            durationLabel: 'Endless',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'pl-shield-noise',
        name: 'Distraction Shield',
        emoji: '🛡️',
        color: '#52B788',
        description: 'Clean white noise to block noisy rooms.',
        tracks: [
          {
            id: 'tr-3',
            title: 'Soft White Noise',
            artist: 'MUGEN Built-in',
            ambientId: 'white-noise',
            durationLabel: 'Endless',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
  }
}

export function loadPlaylistsStore(): PlaylistsStore {
  try {
    const raw = localStorage.getItem(PLAYLISTS_STORAGE_KEY)
    if (!raw) {
      const def = createDefaultPlaylistsStore()
      savePlaylistsStore(def)
      return def
    }
    const parsed = JSON.parse(raw) as Partial<PlaylistsStore>
    if (!Array.isArray(parsed.playlists)) {
      const def = createDefaultPlaylistsStore()
      savePlaylistsStore(def)
      return def
    }
    return {
      playlists: parsed.playlists,
      activePlaylistId:
        typeof parsed.activePlaylistId === 'string' || parsed.activePlaylistId === null
          ? parsed.activePlaylistId
          : (parsed.playlists[0]?.id ?? null),
    }
  } catch {
    return createDefaultPlaylistsStore()
  }
}

export function savePlaylistsStore(store: PlaylistsStore): void {
  try {
    localStorage.setItem(PLAYLISTS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors
  }
}

export function resetPlaylistsStore(): PlaylistsStore {
  const fresh: PlaylistsStore = { playlists: [], activePlaylistId: null }
  savePlaylistsStore(fresh)
  return fresh
}

export function createPlaylistItem(
  partial: Omit<FocusPlaylist, 'id' | 'createdAt' | 'updatedAt'>,
): FocusPlaylist {
  const nowIso = new Date().toISOString()
  return {
    ...partial,
    id: `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: nowIso,
    updatedAt: nowIso,
  }
}
