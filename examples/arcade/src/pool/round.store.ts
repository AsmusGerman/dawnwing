import { createContext, onCleanup, signal } from 'dawnwing'
import { bestOf } from '../shared/best.store'
import type { Random } from '../shared/random'
import { play } from '../shared/sound'
import { createBoard, findSwap, goalOf, MOVES, shuffle, swap, swapped, type Board, type Piece, type Wave } from './board.model'

export type Phase = 'playing' | 'won' | 'lost'

export interface Placed {
  piece: Piece
  at: number
}

export interface Options {
  random: Random
  /** How long things take to move, in milliseconds. Tests do not wait. */
  pause: (milliseconds: number) => Promise<void>
}

export type Round = ReturnType<typeof createRound>
export const RoundContext = createContext<Round>('Round')

/** One game of Tide Pool, level after level: everything that you can see of it, and what you can do. */
export function createRound({ random, pause }: Options) {
  const board = signal<Board>(createBoard(random))
  const phase = signal<Phase>('playing')
  const level = signal(1)
  const moves = signal(MOVES)
  /** Points in this level, and all points before it. */
  const score = signal(0)
  const banked = signal(0)
  const bursts = signal<Wave['bursts']>([])
  /** Two neighbors to try, for someone who has been looking for a while. */
  const hint = signal<[number, number] | undefined>(undefined)
  const best = bestOf('pool')

  let isBusy = false
  let isGone = false
  let idle: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => {
    isGone = true
    clearTimeout(idle)
  })

  function waitForPlayer(): void {
    clearTimeout(idle)
    hint.set(undefined)
    if (!isGone && phase.get() === 'playing') idle = setTimeout(() => hint.set(findSwap(board.get())), 7000)
  }

  async function trySwap(a: number, b: number): Promise<void> {
    if (isBusy || phase.get() !== 'playing') return
    isBusy = true
    const before = board.get()
    const waves = swap(before, a, b, random)
    clearTimeout(idle)
    hint.set(undefined)

    board.set(swapped(before, a, b))
    play({ from: 260, to: 340, seconds: 0.08, volume: 0.05 })
    await pause(190)
    if (waves.length === 0) {
      board.set(before)
      play({ from: 200, to: 140, seconds: 0.14, volume: 0.07 })
      await pause(190)
    } else {
      moves.set(moves.get() - 1)
      await show(waves)
      settle()
    }
    isBusy = false
    waitForPlayer()
  }

  async function show(waves: Wave[]): Promise<void> {
    for (const [index, wave] of waves.entries()) {
      if (isGone) return
      board.set(wave.cleared)
      bursts.set(wave.bursts)
      score.set(score.get() + wave.points)
      // Each wave sounds a step higher than the one before.
      const pitch = 392 * 2 ** (Math.min(index, 7) / 6)
      play({ from: pitch }, { from: pitch * 1.25, after: 0.05 }, { from: pitch * 1.5, seconds: 0.2, after: 0.1 })
      if (wave.bursts.length > 0) play({ from: 0.6, wave: 'noise', seconds: 0.3, volume: 0.08 })
      await pause(210)
      board.set(wave.fallen)
      await pause(430)
    }
    bursts.set([])
  }

  function settle(): void {
    if (isGone) return
    if (score.get() >= goalOf(level.get())) {
      phase.set('won')
      play({ from: 523 }, { from: 659, after: 0.1 }, { from: 784, seconds: 0.4, after: 0.2 })
    } else if (moves.get() === 0) {
      phase.set('lost')
      play({ from: 330, to: 165, seconds: 0.5 })
    } else if (!findSwap(board.get())) {
      board.set(shuffle(board.get(), random))
    }
    best.offer(banked.get() + score.get())
  }

  function begin(nextLevel: number, points: number): void {
    level.set(nextLevel)
    banked.set(points)
    score.set(0)
    moves.set(MOVES)
    board.set(createBoard(random))
    phase.set('playing')
    waitForPlayer()
  }

  waitForPlayer()

  return {
    phase,
    level,
    moves,
    score,
    banked,
    hint,
    bursts,
    pieces: (): Placed[] => board.get().flatMap((piece, at) => (piece ? [{ piece, at }] : [])),
    trySwap,
    nextLevel: () => begin(level.get() + 1, banked.get() + score.get()),
    startOver: () => begin(1, 0),
  }
}
