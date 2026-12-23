import { describe, expect, onTestFinished, test } from 'vitest'
import { computed, createScope, effect, flush, signal, untracked, type ReadonlySignal } from '../../src'

/** The value, or 'circle' if it needs itself. */
function ask(node: ReadonlySignal<unknown>): unknown {
  try {
    return node.get()
  } catch (error) {
    expect((error as Error).message).toContain('cannot read itself')
    return 'circle'
  }
}

/** Follows a value, and returns everything that it was. */
function follow(node: ReadonlySignal<unknown>): unknown[] {
  const seen: unknown[] = []
  onTestFinished(createScope(() => effect(() => void seen.push(ask(node)))))
  return seen
}

/** `a` reads `b`, and `b` reads `a` once `isClosed`. */
function twoThatMayClose() {
  const isClosed = signal(false)
  const base = signal(5)
  const a: ReadonlySignal<number> = computed(() => b.get() + 1)
  const b: ReadonlySignal<number> = computed(() => (isClosed.get() ? a.get() : base.get()))
  return { isClosed, base, a, b }
}

describe('a circle that closes later', () => {
  test('is reported to whoever watches, and goes away again', () => {
    const { isClosed, base, a, b } = twoThatMayClose()
    const [seenA, seenB] = [follow(a), follow(b)]
    isClosed.set(true)
    flush()
    expect([ask(a), ask(b)]).toEqual(['circle', 'circle'])
    base.set(7)
    isClosed.set(false)
    flush()
    expect([seenA, seenB]).toEqual([[6, 'circle', 8], [5, 'circle', 7]])
  })

  test('is reported when nothing watches, whichever is read first', () => {
    for (const first of ['a', 'b'] as const) {
      const both = twoThatMayClose()
      const { isClosed, a, b } = both
      expect([ask(a), ask(b)]).toEqual([6, 5])
      isClosed.set(true)
      expect([ask(both[first]), ask(a), ask(b)]).toEqual(['circle', 'circle', 'circle'])
      isClosed.set(false)
      expect([ask(both[first]), ask(a), ask(b)]).toEqual([first === 'a' ? 6 : 5, 6, 5])
    }
  })

  test('is found through others in between, and also when read without tracking', () => {
    const isClosed = signal(false)
    const top: ReadonlySignal<number> = computed(() => middle.get() + 1)
    const middle: ReadonlySignal<number> = computed(() => bottom.get() + 1)
    const bottom: ReadonlySignal<number> = computed(() => (isClosed.get() ? untracked(() => top.get()) : 0))
    const seen = follow(top)
    isClosed.set(true)
    flush()
    expect(seen).toEqual([2, 'circle'])
  })

  test('is not reported when the way back is not taken any more', () => {
    const isTurned = signal(false)
    const a: ReadonlySignal<number> = computed(() => (isTurned.get() ? 1 : b.get()))
    const b: ReadonlySignal<number> = computed(() => (isTurned.get() ? a.get() : 2))
    const [seenA, seenB] = [follow(a), follow(b)]
    isTurned.set(true)
    flush()
    isTurned.set(false)
    flush()
    expect([seenA, seenB]).toEqual([[2, 1, 2], [2, 1, 2]])
  })

  test('does not hang when someone catches the error and goes on', () => {
    const extra = signal(1)
    const isClosed = signal(false)
    const a: ReadonlySignal<string> = computed(() => `${ask(b)} ${extra.get()}`)
    const b: ReadonlySignal<string> = computed(() => (isClosed.get() ? a.get() : 'open'))
    const seen = follow(a)
    follow(b)
    isClosed.set(true)
    flush()
    for (const next of [2, 3]) {
      extra.set(next)
      flush()
      expect(ask(a)).toBe(`circle ${next}`)
    }
    isClosed.set(false)
    flush()
    expect(seen.at(-1)).toBe('open 3')
  })
})

test('random graphs, with circles that open and close, always agree with plain calculation', () => {
  // The low bits of simpler generators follow a pattern, and then the graphs do too.
  let seed = 11
  const random = (max: number) => {
    seed = (seed + 0x6d2b79f5) | 0
    let mixed = Math.imul(seed ^ (seed >>> 15), seed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) % max
  }
  let circles = 0

  for (let round = 0; round < 150; round++) {
    const inputs = Array.from({ length: 4 }, () => signal(random(6)))
    const size = 8
    const plans = Array.from({ length: size }, () => [random(4), random(size + 4), random(size + 4), random(size + 4)] as const)
    const nodes: ReadonlySignal<number>[] = plans.map(([by, a, b, c]) =>
      computed(() => {
        const read = (index: number) => (index < size ? nodes[index]! : inputs[index - size]!).get()
        return inputs[by]!.get() % 2 ? read(a) + 1 : read(b) + read(c)
      }),
    )
    const calculate = (index: number, busy: readonly number[] = []): number => {
      if (index >= size) return inputs[index - size]!.get()
      if (busy.includes(index)) throw new Error('cannot read itself')
      const [by, a, b, c] = plans[index]!
      const read = (next: number) => calculate(next, [...busy, index])
      return inputs[by]!.get() % 2 ? read(a) + 1 : read(b) + read(c)
    }
    const expected = (index: number) => ask({ get: () => calculate(index) })

    const watched = new Map<number, unknown>()
    const stops = nodes.flatMap((node, index) =>
      random(2) ? [createScope(() => effect(() => void watched.set(index, ask(node))))] : [],
    )
    for (let step = 0; step < 30; step++) {
      inputs[random(4)]!.set(random(6))
      if (random(3) === 0) inputs[random(4)]!.set(random(6))
      const index = random(size)
      if (random(2)) expect(ask(nodes[index]!)).toBe(expected(index))
      flush()
      for (const [index, value] of watched) {
        expect(value).toBe(expected(index))
        if (value === 'circle') circles++
      }
    }
    for (const stop of stops) stop()
  }
  expect(circles).toBeGreaterThan(1000)
})

test('a value keeps updating when the only one that watched it leaves while it is being checked', () => {
  // There is never a circle here: `part` and `sum` need each other only at different moments.
  // The random graphs found this one.
  const isEarly = signal(true)
  const base = signal(1)
  const sum: ReadonlySignal<number> = computed(() => part.get() + 1)
  const total: ReadonlySignal<number> = computed(() => (isEarly.get() ? 0 : sum.get()))
  const first: ReadonlySignal<number> = computed(() => (isEarly.get() ? sum.get() : base.get()))
  const part: ReadonlySignal<number> = computed(() => (isEarly.get() ? 1 : first.get()))
  const seen = follow(total)
  follow(first)
  isEarly.set(false)
  expect(ask(total)).toBe(2)
  flush()
  base.set(3)
  flush()
  expect([seen, ask(total)]).toEqual([[0, 2, 4], 4])
})
