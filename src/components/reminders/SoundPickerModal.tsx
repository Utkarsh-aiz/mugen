import React, { useEffect, useState } from 'react'
import { Upload, Volume2, VolumeX, X } from 'lucide-react'
import type {
  ReminderCustomSound,
  SoundGroupId,
  SoundPitchLabel,
} from '../../types/reminders'
import { soundEngine } from '../../utils/audioEngine'
import { createRemId } from '../../utils/remindersStorage'
import { SOUND_GROUP_META, SOUND_LIBRARY } from '../../utils/soundDefinitions'

interface SoundSelectorProps {
  selectedSoundId: string
  volume: number
  toneShift: SoundPitchLabel
  customSounds: ReminderCustomSound[]
  onSelectSound: (soundId: string) => void
  onAddCustomSound?: (sound: ReminderCustomSound) => void
  onDeleteCustomSound?: (soundId: string) => void
}

export const SoundLibrarySelector: React.FC<SoundSelectorProps> = ({
  selectedSoundId,
  volume,
  toneShift,
  customSounds,
  onSelectSound,
  onAddCustomSound,
  onDeleteCustomSound,
}) => {
  const [activeGroup, setActiveGroup] = useState<SoundGroupId | 'all' | 'custom'>('all')
  const [playingId, setPlayingId] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      soundEngine.stopReminderAlarm()
    }
  }, [])

  const handlePreview = (id: string) => {
    void soundEngine.unlockAudio()
    setPlayingId(id)
    const stop = soundEngine.playSoundOnce(id, volume, toneShift, customSounds)
    window.setTimeout(() => {
      setPlayingId((cur) => (cur === id ? null : cur))
      void stop
    }, 1500)
  }

  const handleUploadCustom = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !onAddCustomSound) return
    if (file.size > 1_500_000) {
      alert('Please choose a short audio file under 1.5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const created: ReminderCustomSound = {
          id: createRemId('csnd'),
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 32),
          dataUrl: reader.result,
          pitch: 'medium',
          createdAt: new Date().toISOString(),
        }
        onAddCustomSound(created)
        onSelectSound(created.id)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const filtered =
    activeGroup === 'custom'
      ? []
      : activeGroup === 'all'
        ? SOUND_LIBRARY
        : SOUND_LIBRARY.filter((s) => s.group === activeGroup)

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'all', label: `All (${SOUND_LIBRARY.length})` },
              { id: 'soft', label: 'Soft / Low' },
              { id: 'medium', label: 'Medium' },
              { id: 'high', label: 'High / Sharp' },
              { id: 'urgent', label: 'Urgent / Loud' },
              { id: 'custom', label: `Custom (${customSounds.length})` },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGroup(g.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer smooth-transition ${
                activeGroup === g.id
                  ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-card)]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {onAddCustomSound && (
          <label className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-85">
            <Upload className="w-3 h-3 text-[var(--accent-primary)]" />
            <span>Upload MP3/WAV</span>
            <input
              type="file"
              accept="audio/mp3,audio/mpeg,audio/wav,audio/ogg"
              onChange={handleUploadCustom}
              className="hidden"
            />
          </label>
        )}
      </div>

      {/* Custom Sounds */}
      {(activeGroup === 'all' || activeGroup === 'custom') && customSounds.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {customSounds.map((cs) => {
            const selected = selectedSoundId === cs.id
            const isPlaying = playingId === cs.id
            return (
              <div
                key={cs.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  selected
                    ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/50'
                    : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSound(cs.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="text-xs font-bold truncate">🎵 {cs.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">Custom upload</div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePreview(cs.id)}
                    className="p-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer"
                    aria-label={`Preview ${cs.name}`}
                  >
                    <Volume2 className={`w-3.5 h-3.5 ${isPlaying ? 'text-[var(--title-green)] animate-pulse' : ''}`} />
                  </button>
                  {onDeleteCustomSound && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomSound(cs.id)}
                      className="p-1 rounded hover:text-red-500 cursor-pointer"
                      aria-label={`Remove ${cs.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Built-in 28 Synth/WAV Sounds */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto thin-scroll pr-1">
          {filtered.map((s) => {
            const selected = selectedSoundId === s.id
            const isPlaying = playingId === s.id
            const grp = SOUND_GROUP_META[s.group]
            return (
              <div
                key={s.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 smooth-transition ${
                  selected
                    ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/50 shadow-xs'
                    : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/65 hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSound(s.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold truncate">{s.name}</span>
                    <span
                      className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase text-white shrink-0"
                      style={{ backgroundColor: grp.color }}
                    >
                      {s.pitch}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">
                    {grp.label} · {s.description}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handlePreview(s.id)}
                  aria-label={`Preview ${s.name}`}
                  className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    isPlaying
                      ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                      : 'bg-[var(--bg-card)] border-[var(--border-card)]'
                  }`}
                >
                  {isPlaying ? (
                    <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-0.5 h-2 bg-white animate-bounce" />
                      <span className="w-0.5 h-3 bg-white animate-pulse" />
                      <span className="w-0.5 h-1.5 bg-white animate-bounce" />
                    </span>
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isPlaying ? 'Playing' : 'Test'}</span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {activeGroup === 'custom' && customSounds.length === 0 && (
        <div className="py-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-card)] rounded-xl">
          <VolumeX className="w-5 h-5 mx-auto mb-1 opacity-60" />
          No custom sounds uploaded yet. Upload a short MP3 or WAV above!
        </div>
      )}
    </div>
  )
}
