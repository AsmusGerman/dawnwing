/** Something that can bring itself up to date. Lower ids were created first. */
export interface Job {
  readonly id: number
  update(): void
  /** Called with what `update` throws. */
  fail(error: unknown): void
}

const MAX_ROUNDS = 1000

let pending: Job[] = []
let spare: Job[] = []
let afterwards: (() => void)[] = []
let inOrder = true
let scheduled = false
let flushing = false

/** Runs `job` in the next microtask, together with everything else that changed. */
export function enqueue(job: Job): void {
  const last = pending[pending.length - 1]
  if (last && last.id > job.id) inOrder = false
  pending.push(job)
  schedule()
}

/** Runs `callback` once, when all pending updates have been applied. */
export function afterUpdates(callback: () => void): void {
  afterwards.push(callback)
  schedule()
}

function schedule(): void {
  if (scheduled || flushing) return
  scheduled = true
  queueMicrotask(flush)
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
    for (let round = 0; pending.length > 0 || afterwards.length > 0; round++) {
      if (round === MAX_ROUNDS) {
        pending = []
        afterwards = []
        throw new Error('[dawnwing] Updates never settle. Check for effect cycles.')
      }
      if (pending.length > 0) runRound()
      else runAfterwards()
    }
  } finally {
    flushing = false
  }
}

function runRound(): void {
  const jobs = pending
  pending = spare
  spare = jobs

  // Parents are created before their children, so running in creation order lets
  // a parent dispose a child before that child does useless work.
  if (!inOrder) jobs.sort((a, b) => a.id - b.id)
  inOrder = true

  try {
    for (const job of jobs) {
      try {
        job.update()
      } catch (error) {
        // One broken effect must not stop the others.
        try {
          job.fail(error)
        } catch (secondary) {
          reportError(secondary)
        }
      }
    }
  } finally {
    // Release references even if reporting an error fails. Newly queued jobs use the other buffer.
    jobs.length = 0
  }
}

function runAfterwards(): void {
  const callbacks = afterwards
  afterwards = []
  for (const callback of callbacks) {
    try {
      callback()
    } catch (error) {
      reportError(error)
    }
  }
}
