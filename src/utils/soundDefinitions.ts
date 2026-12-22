import type { SoundGroupId, SoundPitchLabel } from '../types/reminders'

export interface SoundToneStep {
  /** Start offset in seconds */
  offsetSec: number
  /** Frequency in Hz */
  freqHz: number
  /** Optional target frequency for sweep/siren */
  endFreqHz?: number
  durationSec: number
  waveform: 'sine' | 'triangle' | 'square' | 'sawtooth'
  /** Relative gain 0..1 */
  gain: number
}

export interface SoundDefinition {
  id: string
  /** Safe lowercase [a-z0-9_] name for Android res/raw/<androidRawName>.wav */
  androidRawName: string
  name: string
  group: SoundGroupId
  pitch: SoundPitchLabel
  description: string
  durationSec: number
  steps: SoundToneStep[]
}

export const SOUND_GROUP_META: Record<
  SoundGroupId,
  { label: string; badge: string; color: string }
> = {
  soft: { label: 'Soft / Low', badge: 'Calm', color: '#52B788' },
  medium: { label: 'Medium', badge: 'Balanced', color: '#6FA8DC' },
  high: { label: 'High / Sharp', badge: 'Crisp', color: '#F4A261' },
  urgent: { label: 'Urgent / Loud', badge: 'Alarm', color: '#E76F51' },
}

export const SOUND_LIBRARY: SoundDefinition[] = [
  // ================= SOFT / LOW (7) =================
  {
    id: 'gentle-chimes',
    androidRawName: 'mugen_gentle_chimes',
    name: 'Gentle Chimes',
    group: 'soft',
    pitch: 'low',
    description: 'Soft warm triad chimes',
    durationSec: 1.4,
    steps: [
      { offsetSec: 0, freqHz: 392, durationSec: 0.65, waveform: 'sine', gain: 0.36 },
      { offsetSec: 0.18, freqHz: 493.88, durationSec: 0.7, waveform: 'sine', gain: 0.34 },
      { offsetSec: 0.36, freqHz: 587.33, durationSec: 0.9, waveform: 'triangle', gain: 0.28 },
    ],
  },
  {
    id: 'warm-low-bell',
    androidRawName: 'mugen_warm_low_bell',
    name: 'Warm Low Bell',
    group: 'soft',
    pitch: 'low',
    description: 'Rounded low temple bell',
    durationSec: 1.8,
    steps: [
      { offsetSec: 0, freqHz: 261.63, durationSec: 1.6, waveform: 'sine', gain: 0.48 },
      { offsetSec: 0, freqHz: 523.25, durationSec: 1.0, waveform: 'sine', gain: 0.18 },
      { offsetSec: 0.45, freqHz: 329.63, durationSec: 1.2, waveform: 'sine', gain: 0.28 },
    ],
  },
  {
    id: 'soft-marimba',
    androidRawName: 'mugen_soft_marimba',
    name: 'Soft Marimba',
    group: 'soft',
    pitch: 'low',
    description: 'Woody marimba double tap',
    durationSec: 1.1,
    steps: [
      { offsetSec: 0, freqHz: 293.66, durationSec: 0.35, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.2, freqHz: 349.23, durationSec: 0.4, waveform: 'triangle', gain: 0.4 },
      { offsetSec: 0.42, freqHz: 440, durationSec: 0.6, waveform: 'sine', gain: 0.35 },
    ],
  },
  {
    id: 'deep-singing-bowl',
    androidRawName: 'mugen_deep_singing_bowl',
    name: 'Deep Singing Bowl',
    group: 'soft',
    pitch: 'low',
    description: 'Resonant low Tibetan bowl',
    durationSec: 2.2,
    steps: [
      { offsetSec: 0, freqHz: 196, durationSec: 2.1, waveform: 'sine', gain: 0.5 },
      { offsetSec: 0.04, freqHz: 294, durationSec: 1.8, waveform: 'sine', gain: 0.22 },
      { offsetSec: 0.08, freqHz: 392, durationSec: 1.4, waveform: 'triangle', gain: 0.12 },
    ],
  },
  {
    id: 'calm-pulse',
    androidRawName: 'mugen_calm_pulse',
    name: 'Calm Pulse',
    group: 'soft',
    pitch: 'low',
    description: 'Slow soothing heartbeat swell',
    durationSec: 1.5,
    steps: [
      { offsetSec: 0, freqHz: 220, durationSec: 0.55, waveform: 'sine', gain: 0.38 },
      { offsetSec: 0.65, freqHz: 220, durationSec: 0.75, waveform: 'sine', gain: 0.35 },
    ],
  },
  {
    id: 'velvet-drone',
    androidRawName: 'mugen_velvet_drone',
    name: 'Velvet Chord',
    group: 'soft',
    pitch: 'low',
    description: 'Warm low fifth harmony',
    durationSec: 1.6,
    steps: [
      { offsetSec: 0, freqHz: 174.61, durationSec: 1.5, waveform: 'sine', gain: 0.42 },
      { offsetSec: 0.05, freqHz: 261.63, durationSec: 1.4, waveform: 'triangle', gain: 0.24 },
    ],
  },
  {
    id: 'bamboo-drop',
    androidRawName: 'mugen_bamboo_drop',
    name: 'Bamboo Drop',
    group: 'soft',
    pitch: 'low',
    description: 'Hollow wooden water drop',
    durationSec: 0.95,
    steps: [
      { offsetSec: 0, freqHz: 330, endFreqHz: 495, durationSec: 0.22, waveform: 'sine', gain: 0.42 },
      { offsetSec: 0.32, freqHz: 440, endFreqHz: 620, durationSec: 0.32, waveform: 'sine', gain: 0.36 },
    ],
  },

  // ================= MEDIUM (7) =================
  {
    id: 'classic-bell',
    androidRawName: 'mugen_classic_bell',
    name: 'Classic Bell',
    group: 'medium',
    pitch: 'medium',
    description: 'Balanced desktop chime bell',
    durationSec: 1.5,
    steps: [
      { offsetSec: 0, freqHz: 659.25, durationSec: 1.3, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0, freqHz: 1318.5, durationSec: 0.7, waveform: 'sine', gain: 0.16 },
      { offsetSec: 0.28, freqHz: 880, durationSec: 1.1, waveform: 'sine', gain: 0.28 },
    ],
  },
  {
    id: 'digital-beep',
    androidRawName: 'mugen_digital_beep',
    name: 'Digital Beep',
    group: 'medium',
    pitch: 'medium',
    description: 'Clean digital watch double-beep',
    durationSec: 0.9,
    steps: [
      { offsetSec: 0, freqHz: 880, durationSec: 0.16, waveform: 'square', gain: 0.22 },
      { offsetSec: 0.24, freqHz: 880, durationSec: 0.16, waveform: 'square', gain: 0.22 },
      { offsetSec: 0.48, freqHz: 1046.5, durationSec: 0.26, waveform: 'triangle', gain: 0.3 },
    ],
  },
  {
    id: 'xylophone-bright',
    androidRawName: 'mugen_xylophone_bright',
    name: 'Xylophone',
    group: 'medium',
    pitch: 'medium',
    description: 'Playful 4-note xylophone pop',
    durationSec: 1.1,
    steps: [
      { offsetSec: 0, freqHz: 523.25, durationSec: 0.24, waveform: 'triangle', gain: 0.36 },
      { offsetSec: 0.14, freqHz: 659.25, durationSec: 0.24, waveform: 'triangle', gain: 0.36 },
      { offsetSec: 0.28, freqHz: 783.99, durationSec: 0.26, waveform: 'triangle', gain: 0.38 },
      { offsetSec: 0.42, freqHz: 1046.5, durationSec: 0.55, waveform: 'sine', gain: 0.35 },
    ],
  },
  {
    id: 'harp-arpeggio',
    androidRawName: 'mugen_harp_arpeggio',
    name: 'Harp Arpeggio',
    group: 'medium',
    pitch: 'medium',
    description: 'Flowing plucked harp run',
    durationSec: 1.4,
    steps: [
      { offsetSec: 0, freqHz: 440, durationSec: 0.45, waveform: 'triangle', gain: 0.32 },
      { offsetSec: 0.12, freqHz: 554.37, durationSec: 0.45, waveform: 'triangle', gain: 0.32 },
      { offsetSec: 0.24, freqHz: 659.25, durationSec: 0.5, waveform: 'triangle', gain: 0.34 },
      { offsetSec: 0.36, freqHz: 880, durationSec: 0.85, waveform: 'sine', gain: 0.36 },
    ],
  },
  {
    id: 'notification-ping',
    androidRawName: 'mugen_notification_ping',
    name: 'Notification Ping',
    group: 'medium',
    pitch: 'medium',
    description: 'Crisp two-tone modern ping',
    durationSec: 0.9,
    steps: [
      { offsetSec: 0, freqHz: 784, durationSec: 0.28, waveform: 'sine', gain: 0.42 },
      { offsetSec: 0.18, freqHz: 1174.66, durationSec: 0.55, waveform: 'sine', gain: 0.4 },
    ],
  },
  {
    id: 'retro-game-blip',
    androidRawName: 'mugen_retro_game_blip',
    name: 'Retro Game Blip',
    group: 'medium',
    pitch: 'medium',
    description: '8-bit coin/quest chime',
    durationSec: 0.85,
    steps: [
      { offsetSec: 0, freqHz: 587.33, durationSec: 0.11, waveform: 'square', gain: 0.2 },
      { offsetSec: 0.11, freqHz: 880, durationSec: 0.13, waveform: 'square', gain: 0.22 },
      { offsetSec: 0.24, freqHz: 1174.66, durationSec: 0.35, waveform: 'triangle', gain: 0.32 },
    ],
  },
  {
    id: 'crystal-chord',
    androidRawName: 'mugen_crystal_chord',
    name: 'Crystal Chord',
    group: 'medium',
    pitch: 'medium',
    description: 'Sparkling major-9th bell shimmer',
    durationSec: 1.5,
    steps: [
      { offsetSec: 0, freqHz: 523.25, durationSec: 1.2, waveform: 'sine', gain: 0.3 },
      { offsetSec: 0.08, freqHz: 659.25, durationSec: 1.1, waveform: 'sine', gain: 0.26 },
      { offsetSec: 0.16, freqHz: 987.77, durationSec: 1.1, waveform: 'sine', gain: 0.22 },
      { offsetSec: 0.24, freqHz: 1174.66, durationSec: 1.1, waveform: 'sine', gain: 0.2 },
    ],
  },

  // ================= HIGH / SHARP (7) =================
  {
    id: 'bright-alarm-beeps',
    androidRawName: 'mugen_bright_alarm_beeps',
    name: 'Bright Alarm Beeps',
    group: 'high',
    pitch: 'high',
    description: 'Sharp 4-beat bedside alarm',
    durationSec: 1.2,
    steps: [
      { offsetSec: 0, freqHz: 1760, durationSec: 0.14, waveform: 'square', gain: 0.32 },
      { offsetSec: 0.22, freqHz: 1760, durationSec: 0.14, waveform: 'square', gain: 0.32 },
      { offsetSec: 0.44, freqHz: 1760, durationSec: 0.14, waveform: 'square', gain: 0.34 },
      { offsetSec: 0.66, freqHz: 2093, durationSec: 0.24, waveform: 'square', gain: 0.34 },
    ],
  },
  {
    id: 'school-bell',
    androidRawName: 'mugen_school_bell',
    name: 'School Bell',
    group: 'high',
    pitch: 'high',
    description: 'Rapid metallic striker ring',
    durationSec: 1.4,
    steps: [
      { offsetSec: 0, freqHz: 1480, durationSec: 0.08, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.09, freqHz: 1568, durationSec: 0.08, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.18, freqHz: 1480, durationSec: 0.08, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.27, freqHz: 1568, durationSec: 0.08, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.36, freqHz: 1480, durationSec: 0.08, waveform: 'triangle', gain: 0.42 },
      { offsetSec: 0.45, freqHz: 1568, durationSec: 0.55, waveform: 'triangle', gain: 0.38 },
    ],
  },
  {
    id: 'high-pitched-siren',
    androidRawName: 'mugen_high_pitched_siren',
    name: 'High-Pitched Siren',
    group: 'high',
    pitch: 'high',
    description: 'Sweep up/down sharp siren',
    durationSec: 1.4,
    steps: [
      { offsetSec: 0, freqHz: 1200, endFreqHz: 2200, durationSec: 0.6, waveform: 'sawtooth', gain: 0.28 },
      { offsetSec: 0.62, freqHz: 2200, endFreqHz: 1250, durationSec: 0.65, waveform: 'sawtooth', gain: 0.28 },
    ],
  },
  {
    id: 'rapid-pulses',
    androidRawName: 'mugen_rapid_pulses',
    name: 'Rapid Pulses',
    group: 'high',
    pitch: 'high',
    description: 'Fast 6-pulse staccato ping',
    durationSec: 1.1,
    steps: [
      { offsetSec: 0, freqHz: 1661, durationSec: 0.09, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0.15, freqHz: 1661, durationSec: 0.09, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0.3, freqHz: 1864, durationSec: 0.09, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0.45, freqHz: 1864, durationSec: 0.09, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0.6, freqHz: 2093, durationSec: 0.09, waveform: 'sine', gain: 0.45 },
      { offsetSec: 0.75, freqHz: 2093, durationSec: 0.22, waveform: 'sine', gain: 0.45 },
    ],
  },
  {
    id: 'kitchen-timer-ring',
    androidRawName: 'mugen_kitchen_timer_ring',
    name: 'Kitchen Timer Ring',
    group: 'high',
    pitch: 'high',
    description: 'Bright mechanical timer trill',
    durationSec: 1.3,
    steps: [
      { offsetSec: 0, freqHz: 2100, durationSec: 0.12, waveform: 'triangle', gain: 0.45 },
      { offsetSec: 0.14, freqHz: 2350, durationSec: 0.12, waveform: 'triangle', gain: 0.45 },
      { offsetSec: 0.28, freqHz: 2100, durationSec: 0.12, waveform: 'triangle', gain: 0.45 },
      { offsetSec: 0.42, freqHz: 2350, durationSec: 0.65, waveform: 'sine', gain: 0.42 },
    ],
  },
  {
    id: 'glass-chime-high',
    androidRawName: 'mugen_glass_chime_high',
    name: 'Crystal High Chime',
    group: 'high',
    pitch: 'high',
    description: 'Piercing bright glass bell',
    durationSec: 1.2,
    steps: [
      { offsetSec: 0, freqHz: 1975.53, durationSec: 0.55, waveform: 'sine', gain: 0.42 },
      { offsetSec: 0.24, freqHz: 2637.02, durationSec: 0.8, waveform: 'sine', gain: 0.36 },
    ],
  },
  {
    id: 'whistle-ping',
    androidRawName: 'mugen_whistle_ping',
    name: 'Whistle Ping',
    group: 'high',
    pitch: 'high',
    description: 'Rising attention whistle chirp',
    durationSec: 0.9,
    steps: [
      { offsetSec: 0, freqHz: 1100, endFreqHz: 2200, durationSec: 0.22, waveform: 'sine', gain: 0.42 },
      { offsetSec: 0.32, freqHz: 1400, endFreqHz: 2450, durationSec: 0.28, waveform: 'sine', gain: 0.44 },
    ],
  },

  // ================= URGENT / LOUD (7) =================
  {
    id: 'emergency-alarm',
    androidRawName: 'mugen_emergency_alarm',
    name: 'Emergency Alarm',
    group: 'urgent',
    pitch: 'high',
    description: 'Dual-tone urgent emergency cadence',
    durationSec: 1.5,
    steps: [
      { offsetSec: 0, freqHz: 1480, durationSec: 0.26, waveform: 'sawtooth', gain: 0.38 },
      { offsetSec: 0.28, freqHz: 1108, durationSec: 0.26, waveform: 'sawtooth', gain: 0.38 },
      { offsetSec: 0.56, freqHz: 1480, durationSec: 0.26, waveform: 'sawtooth', gain: 0.4 },
      { offsetSec: 0.84, freqHz: 1108, durationSec: 0.4, waveform: 'sawtooth', gain: 0.4 },
    ],
  },
  {
    id: 'rising-siren',
    androidRawName: 'mugen_rising_siren',
    name: 'Rising Siren',
    group: 'urgent',
    pitch: 'high',
    description: 'Escalating two-stage siren sweep',
    durationSec: 1.6,
    steps: [
      { offsetSec: 0, freqHz: 550, endFreqHz: 1850, durationSec: 0.72, waveform: 'sawtooth', gain: 0.38 },
      { offsetSec: 0.76, freqHz: 700, endFreqHz: 2300, durationSec: 0.76, waveform: 'sawtooth', gain: 0.42 },
    ],
  },
  {
    id: 'rapid-double-beep',
    androidRawName: 'mugen_rapid_double_beep',
    name: 'Rapid Double-Beep',
    group: 'urgent',
    pitch: 'high',
    description: 'Punchy double-beep burst',
    durationSec: 1.2,
    steps: [
      { offsetSec: 0, freqHz: 1950, durationSec: 0.1, waveform: 'square', gain: 0.4 },
      { offsetSec: 0.14, freqHz: 1950, durationSec: 0.1, waveform: 'square', gain: 0.4 },
      { offsetSec: 0.42, freqHz: 1950, durationSec: 0.1, waveform: 'square', gain: 0.42 },
      { offsetSec: 0.56, freqHz: 1950, durationSec: 0.1, waveform: 'square', gain: 0.42 },
      { offsetSec: 0.84, freqHz: 2200, durationSec: 0.14, waveform: 'square', gain: 0.44 },
      { offsetSec: 1.0, freqHz: 2200, durationSec: 0.14, waveform: 'square', gain: 0.44 },
    ],
  },
  {
    id: 'buzzer-alert',
    androidRawName: 'mugen_buzzer_alert',
    name: 'Buzzer Alert',
    group: 'urgent',
    pitch: 'medium',
    description: 'Hard unmistakable game-show buzzer',
    durationSec: 1.2,
    steps: [
      { offsetSec: 0, freqHz: 240, durationSec: 0.45, waveform: 'sawtooth', gain: 0.45 },
      { offsetSec: 0.02, freqHz: 360, durationSec: 0.43, waveform: 'square', gain: 0.25 },
      { offsetSec: 0.56, freqHz: 240, durationSec: 0.5, waveform: 'sawtooth', gain: 0.46 },
    ],
  },
  {
    id: 'low-foghorn-blast',
    androidRawName: 'mugen_low_foghorn_blast',
    name: 'Low Foghorn Blast',
    group: 'urgent',
    pitch: 'low',
    description: 'Deep commanding low brass blast',
    durationSec: 1.8,
    steps: [
      { offsetSec: 0, freqHz: 110, durationSec: 0.85, waveform: 'sawtooth', gain: 0.48 },
      { offsetSec: 0, freqHz: 165, durationSec: 0.85, waveform: 'triangle', gain: 0.34 },
      { offsetSec: 0.95, freqHz: 98, durationSec: 0.8, waveform: 'sawtooth', gain: 0.48 },
    ],
  },
  {
    id: 'klaxon-pulse',
    androidRawName: 'mugen_klaxon_pulse',
    name: 'Klaxon Pulse',
    group: 'urgent',
    pitch: 'medium',
    description: 'Industrial dual-horn klaxon',
    durationSec: 1.3,
    steps: [
      { offsetSec: 0, freqHz: 440, durationSec: 0.28, waveform: 'sawtooth', gain: 0.38 },
      { offsetSec: 0, freqHz: 554, durationSec: 0.28, waveform: 'square', gain: 0.28 },
      { offsetSec: 0.42, freqHz: 440, durationSec: 0.28, waveform: 'sawtooth', gain: 0.38 },
      { offsetSec: 0.42, freqHz: 554, durationSec: 0.28, waveform: 'square', gain: 0.28 },
      { offsetSec: 0.84, freqHz: 493.88, durationSec: 0.35, waveform: 'sawtooth', gain: 0.4 },
    ],
  },
  {
    id: 'critical-beacon',
    androidRawName: 'mugen_critical_beacon',
    name: 'Critical Beacon',
    group: 'urgent',
    pitch: 'high',
    description: 'Urgent high-contrast SOS ping',
    durationSec: 1.4,
    steps: [
      { offsetSec: 0, freqHz: 2093, durationSec: 0.14, waveform: 'square', gain: 0.36 },
      { offsetSec: 0.2, freqHz: 1568, durationSec: 0.14, waveform: 'square', gain: 0.36 },
      { offsetSec: 0.4, freqHz: 2093, durationSec: 0.14, waveform: 'square', gain: 0.38 },
      { offsetSec: 0.65, freqHz: 2349.3, durationSec: 0.55, waveform: 'sawtooth', gain: 0.34 },
    ],
  },
]

export const SOUND_MAP: Record<string, SoundDefinition> = Object.fromEntries(
  SOUND_LIBRARY.map((s) => [s.id, s]),
)

export function getSoundDefinition(soundId?: string | null): SoundDefinition {
  if (soundId && SOUND_MAP[soundId]) return SOUND_MAP[soundId]
  return SOUND_MAP['classic-bell']
}
