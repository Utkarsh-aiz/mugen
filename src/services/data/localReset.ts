import { deleteVisionImage, getAllVisionImages } from '../../utils/indexedDb'
import { resetGoalsTasksStore } from '../../utils/goalsTasksStorage'
import { saveNotesStore } from '../../utils/notesStorage'
import { resetRemindersStore } from '../../utils/remindersStorage'
import { clearSampleData } from '../../utils/storage'
import {
  DEFAULT_FOCUS_CATEGORIES,
  DEFAULT_TIMER_SETTINGS,
  createIdleActiveTimer,
  saveTimerStore,
} from '../../utils/timerStorage'
import { resetPlaylistsStore } from './playlistsStorage'

export async function wipeAllLocalAppData(currentMonthKey: string): Promise<void> {
  try {
    const imgs = await getAllVisionImages()
    for (const k of Object.keys(imgs)) {
      await deleteVisionImage(k)
    }
  } catch {
    // ignore IndexedDB wipe errors
  }

  clearSampleData(currentMonthKey)
  saveNotesStore({ notebooks: [], sections: [], pages: [], activePageId: null })
  saveTimerStore({
    settings: DEFAULT_TIMER_SETTINGS,
    active: createIdleActiveTimer('pomodoro', DEFAULT_TIMER_SETTINGS),
    categories: DEFAULT_FOCUS_CATEGORIES,
    sessions: [],
  })
  resetGoalsTasksStore(true)
  resetRemindersStore(true)
  resetPlaylistsStore()

  try {
    const keysToClear = [
      'htp_settings_v1',
      'htp_settings_updated_v1',
      'htp_backups_v1',
      'htp_firebase_sync_meta_v1',
      'mugen_rem_fired_v1',
      'mugen_pre_cloud_backup_v1',
      'mugen_guest_mode_v1',
    ]
    for (const k of keysToClear) {
      localStorage.removeItem(k)
    }
  } catch {
    // ignore
  }
}

export function clearSensitiveInMemoryDataOnSignOut(): void {
  try {
    localStorage.removeItem('htp_firebase_sync_meta_v1')
  } catch {
    // ignore
  }
}
