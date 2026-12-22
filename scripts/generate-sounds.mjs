import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SOUND_LIBRARY } from '../src/utils/soundDefinitions.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const androidRawDir = path.join(rootDir, 'android/app/src/main/res/raw')
const publicSoundsDir = path.join(rootDir, 'public/sounds')

fs.mkdirSync(androidRawDir, { recursive: true })
fs.mkdirSync(publicSoundsDir, { recursive: true })

const SAMPLE_RATE = 22050

function sampleWaveform(type, phase) {
  const frac = phase - Math.floor(phase)
  switch (type) {
    case 'triangle':
      return 1 - 4 * Math.abs(Math.round(frac - 0.25) - (frac - 0.25))
    case 'square':
      return frac < 0.5 ? 0.65 : -0.65
    case 'sawtooth':
      return (2 * frac - 1) * 0.75
    case 'sine':
    default:
      return Math.sin(2 * Math.PI * frac)
  }
}

function renderSoundWav(sound) {
  const totalSamples = Math.max(1, Math.ceil((sound.durationSec + 0.08) * SAMPLE_RATE))
  const mix = new Float32Array(totalSamples)

  for (const step of sound.steps) {
    const startIdx = Math.floor(step.offsetSec * SAMPLE_RATE)
    const len = Math.floor(step.durationSec * SAMPLE_RATE)
    let phase = 0
    for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
      const t = i / SAMPLE_RATE
      const progress = i / Math.max(1, len)
      const freq = step.endFreqHz
        ? step.freqHz + (step.endFreqHz - step.freqHz) * progress
        : step.freqHz
      phase += freq / SAMPLE_RATE

      // Attack 25ms + exponential decay envelope matching Web Audio synth
      const attack = Math.min(1, t / 0.025)
      const decay = Math.pow(0.001, progress)
      const env = attack * decay
      mix[startIdx + i] += sampleWaveform(step.waveform, phase) * step.gain * env
    }
  }

  // Soft-clip / normalize and encode 16-bit PCM mono WAV
  const pcm = Buffer.alloc(44 + totalSamples * 2)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(36 + totalSamples * 2, 4)
  pcm.write('WAVE', 8)
  pcm.write('fmt ', 12)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(SAMPLE_RATE, 24)
  pcm.writeUInt32LE(SAMPLE_RATE * 2, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(totalSamples * 2, 40)

  for (let i = 0; i < totalSamples; i++) {
    const clamped = Math.max(-0.95, Math.min(0.95, mix[i]))
    pcm.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2)
  }
  return pcm
}

let count = 0
for (const sound of SOUND_LIBRARY) {
  const wav = renderSoundWav(sound)
  fs.writeFileSync(path.join(androidRawDir, `${sound.androidRawName}.wav`), wav)
  fs.writeFileSync(path.join(publicSoundsDir, `${sound.id}.wav`), wav)
  count += 1
}

console.log(`Generated ${count} synchronized sound WAV files in res/raw and public/sounds.`)
