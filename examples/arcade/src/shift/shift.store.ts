import { createContext, signal } from 'dawnwing'
import { bestOf } from '../shared/best.store'
import { play, type Tone } from '../shared/sound'
import { LEVELS } from './level.model'
import { enterLevel, stepWorld, type Controls, type Happening, type World } from './world.model'

export type Phase = 'ready' | 'playing' | 'paused' | 'done' | 'finished' | 'over'

/** One visit to a floor. Trying again is a new visit. */
export interface Visit {
  id: number
  floor: number
  world: World
}

export type Shift = ReturnType<typeof createShift>
export const ShiftContext = createContext<Shift>('Shift')

/**
 * One night. The world changes many times a second and is a plain object. What people read, such as
 * their health, is a signal, so the page changes only when a number does.
 */
export function createShift() {
  let before: World | undefined
  const createVisit = (id: number, floor: number): Visit => ({ id, floor, world: enterLevel(LEVELS[floor]!, before) })

  const visit = signal(createVisit(1, 0))
  const phase = signal<Phase>('ready')
  const health = signal(0)
  const charge = signal(0)
  const hasKey = signal(false)
  const score = signal(0)
  const items = signal<World['items']>([])
  const sparks = signal<World['sparks']>([])
  const seen = signal(0)
  const message = signal('')
  /** These go up by one each time, for the page to answer with a flash. */
  const zaps = signal(0)
  const wounds = signal(0)
  const best = bestOf('shift')
  let messageLeft = 0

  function show(): void {
    const { world } = visit.get()
    health.set(Math.ceil(world.player.health))
    charge.set(Math.floor(world.player.charge))
    hasKey.set(world.player.hasKey)
    score.set(world.score)
    items.set(world.items)
    sparks.set(world.sparks)
    seen.set(world.seen.size)
  }

  function say(text: string): void {
    message.set(text)
    messageLeft = 2.2
  }

  function happen(what: Happening): void {
    const text = MESSAGES[what]
    // Some things go on for as long as you stand there. Once is enough.
    if (text && text === message.get()) return void (messageLeft = 2.2)
    if (text) say(text)
    const tones = SOUNDS[what]
    if (tones) play(...tones)
    if (what === 'zap') zaps.set(zaps.get() + 1)
    if (what === 'hurt') wounds.set(wounds.get() + 1)
    if (what === 'over') end('over')
    if (what === 'done') end(visit.get().floor + 1 < LEVELS.length ? 'done' : 'finished')
  }

  function end(next: Phase): void {
    phase.set(next)
    best.offer(visit.get().world.score)
  }

  function go(floor: number): void {
    visit.set(createVisit(visit.get().id + 1, floor))
    message.set('')
    phase.set('playing')
    show()
  }

  show()

  return {
    visit,
    phase,
    health,
    charge,
    hasKey,
    score,
    items,
    sparks,
    seen,
    message,
    zaps,
    wounds,
    step(controls: Controls, seconds: number) {
      if (phase.get() !== 'playing') return
      messageLeft -= seconds
      if (messageLeft <= 0) message.set('')
      stepWorld(visit.get().world, controls, seconds, happen)
      show()
    },
    play: () => phase.set('playing'),
    pause: () => {
      if (phase.get() === 'playing') phase.set('paused')
    },
    nextFloor() {
      before = visit.get().world
      go(visit.get().floor + 1)
    },
    tryAgain: () => go(visit.get().floor),
    startOver() {
      before = undefined
      go(0)
    },
  }
}

const MESSAGES: Partial<Record<Happening, string>> = {
  locked: 'Locked. The yellow key is somewhere on this floor.',
  'lift blocked': 'The lift has no power while the big press is on.',
  key: 'You found the key.',
  battery: 'A fresh battery for the remote.',
  coffee: 'Hot coffee. That helps.',
  empty: 'The remote is empty. Wait a moment, or find a battery.',
}

const SOUNDS: Partial<Record<Happening, Tone[]>> = {
  zap: [{ from: 1400, to: 240, seconds: 0.13, wave: 'square', volume: 0.05 }],
  empty: [{ from: 160, seconds: 0.05, wave: 'square', volume: 0.04 }],
  hit: [{ from: 0.9, wave: 'noise', seconds: 0.1, volume: 0.09 }],
  'switched off': [
    { from: 620, to: 60, seconds: 0.6, wave: 'sawtooth', volume: 0.07 },
    { from: 0.4, wave: 'noise', seconds: 0.3, volume: 0.12 },
  ],
  hurt: [{ from: 170, to: 70, seconds: 0.22, wave: 'sawtooth', volume: 0.12 }],
  spark: [{ from: 300, to: 900, seconds: 0.18, wave: 'sawtooth', volume: 0.04 }],
  door: [{ from: 0.18, wave: 'noise', seconds: 0.4, volume: 0.09 }],
  locked: [{ from: 130, seconds: 0.09, wave: 'square', volume: 0.05 }, { from: 110, seconds: 0.12, wave: 'square', volume: 0.05, after: 0.12 }],
  key: [{ from: 660 }, { from: 880, after: 0.09 }, { from: 1320, seconds: 0.3, after: 0.18 }],
  battery: [{ from: 440 }, { from: 660, after: 0.08 }],
  coffee: [{ from: 392 }, { from: 523, seconds: 0.2, after: 0.09 }],
  done: [{ from: 523 }, { from: 659, after: 0.12 }, { from: 784, after: 0.24 }, { from: 1046, seconds: 0.5, after: 0.36 }],
  over: [{ from: 330, to: 80, seconds: 1, wave: 'sawtooth', volume: 0.08 }],
}
