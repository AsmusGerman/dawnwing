import { expect, test } from 'vitest'
import { computed, createScope, flush, signal } from '../../src'
import { traceEffect, type TraceEvent } from '../../src/debug'

test('reports actual links and ignores reads in the reporter', () => {
  const branch = signal(true)
  const left = signal(0)
  const right = signal(0)
  const events: TraceEvent[] = []
  const stop = createScope(() => traceEffect(() => {
    if (branch.get()) left.get()
    else right.get()
  }, event => {
    right.get()
    events.push(event)
  }))
  right.set(1)
  flush()
  expect(events).toHaveLength(1)
  branch.set(false)
  flush()
  const run = events[2]
  expect(run?.type === 'run' && run.dependencies[1]).toBe(right)
  left.set(1)
  flush()
  stop()
  right.set(2)
  flush()
  expect(events.map(e => e.type)).toEqual(['run', 'invalidate', 'run', 'dispose'])
})

test('invalidation can settle without running the effect', () => {
  const count = signal(0)
  const odd = computed(() => count.get() % 2)
  const events: string[] = []
  const stop = createScope(() => traceEffect(() => odd.get(), event => events.push(event.type)))
  count.set(2)
  flush()
  stop()
  expect(events).toEqual(['run', 'invalidate', 'dispose'])
})
