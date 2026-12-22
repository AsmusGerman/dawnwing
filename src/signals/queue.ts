/** Something that can bring itself up to date. Lower ids were created first. */
export interface Job {
  readonly id: number
  update(): void
}

const MAX_ROUNDS = 1000

let pending: Job[] = []
let inOrder = true
let scheduled = false
let flushing = false

/** Runs `job` in the next microtask, together with everything else that changed. */
export function enqueue(job: Job): void {
  const last = pending[pending.length - 1]
  if (last && last.id > job.id) inOrder = false
  pending.push(job)

  if (!scheduled && !flushing) {
    scheduled = true
    queueMicrotask(flush)
  }
}

/**
 * Applies pending updates now instead of in the next microtask.
 * Useful in tests, and before measuring layout.
 */
export function flush(): void {
  scheduled = false
  if (flushing) return
  flushing = true

  try {
    for (let round = 0; pending.length > 0; round++) {
      if (round === MAX_ROUNDS) {
        pending = []
        throw new Error('[zyo] Updates never settle: an effect keeps changing a signal it depends on.')
      }
      runRound()
    }
  } finally {
    flushing = false
  }
}

function runRound(): void {
  const jobs = pending
  pending = []

  // Parents are created before their children, so running in creation order lets
  // a parent dispose a child before that child does useless work.
  if (!inOrder) jobs.sort((a, b) => a.id - b.id)
  inOrder = true

  for (const job of jobs) {
    try {
      job.update()
    } catch (error) {
      // One broken effect must not stop the others.
      reportError(error)
    }
  }
}
