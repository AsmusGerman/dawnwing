import { expect, test } from 'vitest'
import { afterUpdates, enqueue, flush, type Job } from '../../src/signals/queue'

test('jobs scheduled during a round run in order before callbacks, including on the next flush', () => {
  const calls: number[] = []
  function job(id: number, run?: () => void): Job {
    return {
      id,
      update() {
        calls.push(id)
        run?.()
      },
      fail(error) { throw error },
    }
  }
  for (let i = 0; i < 2; i++) {
    enqueue(job(3, () => {
      enqueue(job(2))
      enqueue(job(1))
      flush()
    }))
    enqueue(job(4))
    afterUpdates(() => calls.push(5))
    flush()
  }
  expect(calls).toEqual([3, 4, 1, 2, 5, 3, 4, 1, 2, 5])
})
