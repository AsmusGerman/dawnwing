import { signal, type ReadonlySignal } from 'dawnwing'

export interface Best {
  /** The best score so far, or 0. */
  readonly score: ReadonlySignal<number>
  /** Keeps a score if it is better. */
  offer(score: number): void
}

const all = new Map<string, Best>()

/** The best score of a game, kept in this browser. */
export function bestOf(game: string): Best {
  let best = all.get(game)
  if (!best) all.set(game, (best = createBest(`dawnwing-arcade-${game}`)))
  return best
}

function createBest(key: string): Best {
  const score = signal(read(key))
  return {
    score,
    offer(next) {
      if (next <= score.get()) return
      score.set(next)
      try {
        localStorage.setItem(key, String(next))
      } catch {
        // The browser keeps nothing for us, for example in a private window. It still counts for now.
      }
    },
  }
}

function read(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0
  } catch {
    return 0
  }
}
