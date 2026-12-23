import { signal } from 'dawnwing'

/** One tone that slides from one pitch to another. Short ones in a row make all sounds of the arcade. */
export interface Tone {
  from: number
  to?: number
  seconds?: number
  wave?: OscillatorType | 'noise'
  volume?: number
  after?: number
}

export const isSoundOn = signal(true)

let context: AudioContext | undefined

/** Browsers only allow sound after a click or a key, and all sounds follow one of those. */
export function play(...tones: Tone[]): void {
  if (!isSoundOn.get()) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  for (const { from, to = from, seconds = 0.12, wave = 'triangle', volume = 0.12, after = 0 } of tones) {
    const start = context.currentTime + after
    const gain = context.createGain()
    gain.gain.setValueAtTime(volume, start)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
    gain.connect(context.destination)
    const source = wave === 'noise' ? createNoise(context, from) : createTone(context, wave, from, to, start, seconds)
    source.connect(gain)
    source.start(start)
    source.stop(start + seconds)
  }
}

function createTone(context: AudioContext, wave: OscillatorType, from: number, to: number, start: number, seconds: number) {
  const tone = context.createOscillator()
  tone.type = wave
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, start + seconds)
  return tone
}

function createNoise(context: AudioContext, speed: number) {
  const buffer = context.createBuffer(1, context.sampleRate / 2, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = context.createBufferSource()
  noise.buffer = buffer
  noise.playbackRate.value = speed
  return noise
}
