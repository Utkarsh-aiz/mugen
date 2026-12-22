import type { ReminderCustomSound, SoundPitchLabel } from '../types/reminders'
import type { AlertSoundId, AmbientSoundId } from '../types/timer'
import { getSoundDefinition } from './soundDefinitions'

export type AudioPermissionState = 'unknown' | 'ready' | 'blocked'

export interface ReminderPlayOptions {
  volume?: number
  toneShift?: SoundPitchLabel
  repeatCount?: number
  ringUntilDismissed?: boolean
  ringDurationSec?: number
  gentleWakeFadeIn?: boolean
  customSounds?: ReminderCustomSound[]
  escalationStep?: number
  escalationVolumeStep?: number
  onEnded?: () => void
}

const PITCH_MULTIPLIER: Record<SoundPitchLabel, number> = {
  low: 0.78,
  medium: 1.0,
  high: 1.28,
}

class WebAudioSoundEngine {
  private ctx: AudioContext | null = null
  private ambientStopper: (() => void) | null = null
  private ambientGain: GainNode | null = null
  private activeAlarmStopper: (() => void) | null = null
  private audioState: AudioPermissionState = 'unknown'
  private listeners = new Set<(state: AudioPermissionState) => void>()

  private notifyState(state: AudioPermissionState): void {
    if (this.audioState === state) return
    this.audioState = state
    for (const cb of this.listeners) {
      cb(state)
    }
  }

  getAudioState(): AudioPermissionState {
    return this.audioState
  }

  subscribeAudioState(cb: (state: AudioPermissionState) => void): () => void {
    this.listeners.add(cb)
    cb(this.audioState)
    return () => {
      this.listeners.delete(cb)
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.ctx.onstatechange = () => {
        if (!this.ctx) return
        this.notifyState(this.ctx.state === 'running' ? 'ready' : 'blocked')
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') this.notifyState('ready')
        })
        .catch(() => {
          this.notifyState('blocked')
        })
      this.notifyState('blocked')
    } else if (this.ctx.state === 'running') {
      this.notifyState('ready')
    }
    return this.ctx
  }

  async unlockAudio(): Promise<boolean> {
    const ctx = this.ensureContext()
    if (!ctx) return false
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        this.notifyState('blocked')
        return false
      }
    }
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
    } catch {
      // ignore
    }
    const ok = ctx.state === 'running'
    this.notifyState(ok ? 'ready' : 'blocked')
    return ok
  }

  /** Legacy Focus Timer alert sound */
  playAlert(soundId: AlertSoundId, volume = 0.7): void {
    const mapped =
      soundId === 'zen-bell'
        ? 'warm-low-bell'
        : soundId === 'soft-chime'
          ? 'gentle-chimes'
          : soundId === 'arcade-spark'
            ? 'retro-game-blip'
            : 'deep-singing-bowl'
    this.playSoundOnce(mapped, volume, 'medium')
  }

  playSoundOnce(
    soundId: string,
    volume = 0.8,
    toneShift: SoundPitchLabel = 'medium',
    customSounds: ReminderCustomSound[] = [],
  ): () => void {
    const custom = customSounds.find((c) => c.id === soundId)
    if (custom && typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(custom.dataUrl)
        audio.volume = Math.max(0.01, Math.min(1, volume))
        void audio.play().catch(() => {
          this.notifyState('blocked')
        })
        return () => {
          try {
            audio.pause()
            audio.currentTime = 0
          } catch {
            // ignore
          }
        }
      } catch {
        // fallback to synth
      }
    }

    const ctx = this.ensureContext()
    if (!ctx) return () => {}
    const def = getSoundDefinition(soundId)
    const vol = Math.max(0.01, Math.min(1, volume))
    const shiftMult = PITCH_MULTIPLIER[toneShift] ?? 1.0
    const now = ctx.currentTime
    const activeNodes: AudioScheduledSourceNode[] = []

    for (const step of def.steps) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = step.waveform
      const startFreq = Math.max(45, step.freqHz * shiftMult)
      osc.frequency.setValueAtTime(startFreq, now + step.offsetSec)
      if (step.endFreqHz) {
        const endFreq = Math.max(45, step.endFreqHz * shiftMult)
        osc.frequency.linearRampToValueAtTime(
          endFreq,
          now + step.offsetSec + step.durationSec,
        )
      }
      const peak = Math.max(0.002, vol * step.gain)
      gain.gain.setValueAtTime(0.0001, now + step.offsetSec)
      gain.gain.exponentialRampToValueAtTime(peak, now + step.offsetSec + 0.025)
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + step.offsetSec + step.durationSec,
      )
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + step.offsetSec)
      osc.stop(now + step.offsetSec + step.durationSec + 0.04)
      activeNodes.push(osc)
    }

    return () => {
      for (const n of activeNodes) {
        try {
          n.stop()
        } catch {
          // ignore
        }
      }
    }
  }

  playReminderAlarm(soundId: string, opts: ReminderPlayOptions = {}): () => void {
    this.stopReminderAlarm()

    const baseVol = Math.max(0.05, Math.min(1, opts.volume ?? 0.8))
    const escBoost =
      (opts.escalationStep ?? 0) * (opts.escalationVolumeStep ?? 0.15)
    const targetVol = Math.min(1, baseVol + escBoost)
    const toneShift = opts.toneShift ?? 'medium'
    const customSounds = opts.customSounds ?? []
    const def = getSoundDefinition(soundId)
    const cycleGapMs = Math.max(900, Math.round(def.durationSec * 1000) + 450)

    const maxCycles = opts.ringUntilDismissed
      ? 999
      : Math.max(1, opts.repeatCount ?? 1)
    const maxDurationMs = opts.ringUntilDismissed
      ? 180_000
      : Math.max(1500, (opts.ringDurationSec ?? 12) * 1000)

    let stopped = false
    let cycle = 0
    let timerId: number | null = null
    let stopCurrent: (() => void) | null = null
    const startedAt = Date.now()

    const runCycle = () => {
      if (stopped) return
      if (cycle >= maxCycles || Date.now() - startedAt >= maxDurationMs) {
        this.stopReminderAlarm()
        opts.onEnded?.()
        return
      }
      const fadeFactor = opts.gentleWakeFadeIn
        ? Math.min(1, 0.25 + cycle * 0.25)
        : 1
      stopCurrent = this.playSoundOnce(
        soundId,
        targetVol * fadeFactor,
        toneShift,
        customSounds,
      )
      cycle += 1
      if (cycle < maxCycles) {
        timerId = window.setTimeout(runCycle, cycleGapMs)
      } else {
        timerId = window.setTimeout(() => {
          if (!stopped) {
            this.stopReminderAlarm()
            opts.onEnded?.()
          }
        }, cycleGapMs)
      }
    }

    runCycle()

    const stopper = () => {
      stopped = true
      if (timerId !== null) window.clearTimeout(timerId)
      if (stopCurrent) stopCurrent()
      if (this.activeAlarmStopper === stopper) {
        this.activeAlarmStopper = null
      }
    }
    this.activeAlarmStopper = stopper
    return stopper
  }

  stopReminderAlarm(): void {
    if (this.activeAlarmStopper) {
      this.activeAlarmStopper()
      this.activeAlarmStopper = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // ignore
      }
    }
  }

  speakReminder(text: string, volume = 0.85): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(text)
      utt.volume = Math.max(0.1, Math.min(1, volume))
      utt.rate = 1.0
      window.speechSynthesis.speak(utt)
    } catch {
      // ignore
    }
  }

  vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern)
      } catch {
        // ignore
      }
    }
  }

  startAmbient(soundId: AmbientSoundId, volume: number, muted: boolean): void {
    this.stopAmbient()
    if (soundId === 'none' || muted) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const master = ctx.createGain()
    master.gain.value = Math.max(0.001, Math.min(1, volume)) * 0.22
    master.connect(ctx.destination)
    this.ambientGain = master

    const cleanups: Array<() => void> = []

    const createNoiseSource = (pink: boolean) => {
      const bufferSize = ctx.sampleRate * 2
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const output = buffer.getChannelData(0)
      let b0 = 0
      let b1 = 0
      let b2 = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        if (pink) {
          b0 = 0.99765 * b0 + white * 0.099046
          b1 = 0.963 * b1 + white * 0.2965164
          b2 = 0.57 * b2 + white * 1.0526913
          output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12
        } else {
          output[i] = white * 0.35
        }
      }
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      return src
    }

    if (soundId === 'white-noise') {
      const src = createNoiseSource(true)
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 1400
      src.connect(filter)
      filter.connect(master)
      src.start()
      cleanups.push(() => src.stop())
    } else if (soundId === 'rain') {
      const src = createNoiseSource(true)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 950
      filter.Q.value = 0.65
      src.connect(filter)
      filter.connect(master)
      src.start()
      cleanups.push(() => src.stop())
    } else if (soundId === 'cafe') {
      const src = createNoiseSource(true)
      const low = ctx.createBiquadFilter()
      low.type = 'bandpass'
      low.frequency.value = 420
      low.Q.value = 1.1
      src.connect(low)
      low.connect(master)
      src.start()
      cleanups.push(() => src.stop())
    } else if (soundId === 'lofi') {
      const chordFreqs = [220, 261.63, 329.63, 392]
      for (const f of chordFreqs) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        const lp = ctx.createBiquadFilter()
        osc.type = 'triangle'
        osc.frequency.value = f
        lp.type = 'lowpass'
        lp.frequency.value = 600
        g.gain.value = 0.14
        osc.connect(lp)
        lp.connect(g)
        g.connect(master)
        osc.start()
        cleanups.push(() => osc.stop())
      }
      const noise = createNoiseSource(true)
      const nGain = ctx.createGain()
      nGain.gain.value = 0.12
      noise.connect(nGain)
      nGain.connect(master)
      noise.start()
      cleanups.push(() => noise.stop())
    }

    this.ambientStopper = () => {
      for (const fn of cleanups) {
        try {
          fn()
        } catch {
          // ignore
        }
      }
      try {
        master.disconnect()
      } catch {
        // ignore
      }
    }
  }

  updateAmbientVolume(volume: number, muted: boolean): void {
    if (this.ambientGain) {
      this.ambientGain.gain.value = muted
        ? 0
        : Math.max(0.001, Math.min(1, volume)) * 0.22
    }
  }

  stopAmbient(): void {
    if (this.ambientStopper) {
      this.ambientStopper()
      this.ambientStopper = null
    }
    this.ambientGain = null
  }

  /**
   * Subtle glass tap for premium UI interactions (check-offs, toggles).
   */
  playPremiumUiTap(volume = 0.12): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1180, now)
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(Math.min(0.25, volume), now + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.06)
  }

  /**
   * Warm harmonic glass chime for premium timer/goal completions.
   */
  playPremiumChime(volume = 0.35): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const freqs = [523.25, 659.25, 783.99, 1046.5]
    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.09
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(volume * 0.25, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.95)
    })
  }
}

export const soundEngine = new WebAudioSoundEngine()
