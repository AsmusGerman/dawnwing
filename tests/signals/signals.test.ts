import { describe, expect, expectTypeOf, onTestFinished, test } from 'vitest'
import { computed, flush, isSignal, signal, untracked, type ReadonlySignal, type Signal } from '../../src'
import { Reaction, type State } from '../../src/signals/signals'
import { captureReportedErrors } from '../helpers'

/** Stage 1 has no public effect yet, so the tests watch signals with a bare reaction. */
function watch(run: () => void): () => void {
  const reaction = new Reaction({ react: run, fail: (error) => reportError(error) })
  reaction.start()
  onTestFinished(() => reaction.stop())
  return () => reaction.stop()
}

describe('signal', () => {
  test('holds a value that can change', () => {
    const count = signal(1)
    count.set(2)
    expect(count.get()).toBe(2)
  })

  test('is typed, and a computed cannot be set', () => {
    expectTypeOf(signal(1)).toEqualTypeOf<Signal<number>>()
    expectTypeOf(computed(() => 'a')).toEqualTypeOf<ReadonlySignal<string>>()
    expectTypeOf<ReadonlySignal<number>>().not.toHaveProperty('set')
  })

  test('isSignal recognises signals only', () => {
    expect([signal(0), computed(() => 0)].every(isSignal)).toBe(true)
    expect([null, 1, {}, { get() {} }, () => 1].some(isSignal)).toBe(false)
  })
})

describe('computed', () => {
  test('is lazy and cached', () => {
    const count = signal(1)
    let runs = 0
    const double = computed(() => (runs++, count.get() * 2))

    expect(runs).toBe(0)
    expect([double.get(), double.get()]).toEqual([2, 2])
    expect(runs).toBe(1)
    count.set(5)
    expect(double.get()).toBe(10)
    expect(runs).toBe(2)
  })

  test('follows only what its latest run read', () => {
    const useA = signal(true)
    const a = signal('a')
    let runs = 0
    const value = computed(() => (runs++, useA.get() ? a.get() : 'none'))
    value.get()
    useA.set(false)
    value.get()
    a.set('changed')
    expect(value.get()).toBe('none')
    expect(runs).toBe(2)
  })

  test('throws its error at every reader, then recovers', () => {
    const input = signal(0)
    const checked = computed(() => {
      if (input.get() === 0) throw new Error('zero')
      return input.get()
    })
    expect(() => checked.get()).toThrow('zero')
    expect(() => checked.get()).toThrow('zero')
    input.set(3)
    expect(checked.get()).toBe(3)
  })

  test('reports a computed that reads itself', () => {
    const self: ReadonlySignal<number> = computed(() => self.get() + 1)
    expect(() => self.get()).toThrow('cannot read itself')
  })

  test('works again after its last watcher leaves', () => {
    const count = signal(1)
    const double = computed(() => count.get() * 2)
    watch(() => double.get())()
    count.set(4)
    expect(double.get()).toBe(8)
  })
})

describe('updates', () => {
  test('are deferred to a microtask and batched', async () => {
    const a = signal(1)
    const b = signal(1)
    const seen: number[] = []
    watch(() => seen.push(a.get() + b.get()))

    a.set(10)
    b.set(10)
    expect(seen).toEqual([2])
    await Promise.resolve()
    expect(seen).toEqual([2, 20])
  })

  test('flush applies them now', () => {
    const count = signal(0)
    const seen: number[] = []
    watch(() => seen.push(count.get()))
    count.set(1)
    flush()
    expect(seen).toEqual([0, 1])
  })

  test('are skipped when the value ends up the same', () => {
    const count = signal(1)
    const isPositive = computed(() => count.get() > 0)
    let runs = 0
    watch(() => (runs++, isPositive.get()))
    count.set(2)
    flush()
    count.set(5)
    count.set(2)
    flush()
    expect(runs).toBe(1)
  })

  test('never show a half-updated state (diamond)', () => {
    const name = signal('a')
    const upper = computed(() => name.get().toUpperCase())
    const seen: string[] = []
    watch(() => seen.push(name.get() + upper.get()))
    name.set('b')
    flush()
    expect(seen).toEqual(['aA', 'bB'])
  })

  test('stop after the reaction stops', () => {
    const count = signal(0)
    let runs = 0
    const stop = watch(() => (runs++, count.get()))
    count.set(1)
    stop()
    flush()
    count.set(2)
    flush()
    expect(runs).toBe(1)
  })

  test('untracked reads do not subscribe', () => {
    const tracked = signal(0)
    const ignored = signal(0)
    let runs = 0
    watch(() => (runs++, tracked.get(), untracked(() => ignored.get())))
    ignored.set(1)
    flush()
    expect(runs).toBe(1)
  })

  test('one failing reaction does not stop the others, and it can recover', () => {
    const errors = captureReportedErrors()
    const count = signal(0)
    const seen: string[] = []
    watch(() => {
      if (count.get() === 1) throw new Error('boom')
      seen.push(`first ${count.get()}`)
    })
    watch(() => seen.push(`second ${count.get()}`))
    count.set(1)
    flush()
    count.set(2)
    flush()
    expect(errors).toEqual(['boom'])
    expect(seen).toEqual(['first 0', 'second 0', 'second 1', 'first 2', 'second 2'])
  })

  test('a loop between two reactions is reported, not endless', () => {
    const a = signal(0)
    const b = signal(0)
    watch(() => b.set(a.get() + 1))
    watch(() => a.set(b.get() + 1))
    expect(() => flush()).toThrow('never settle')
  })
})

test('random graphs always agree with a plain recalculation', () => {
  let seed = 42
  const random = (max: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % max

  for (let round = 0; round < 60; round++) {
    const inputs = Array.from({ length: 4 }, () => signal(random(10)))
    const nodes: ReadonlySignal<number>[] = [...inputs]
    const plain: (() => number)[] = inputs.map((input) => () => untracked(() => input.get()))
    for (let i = 0; i < 12; i++) {
      const [a, b, c] = [random(nodes.length), random(nodes.length), random(nodes.length)]
      const [na, nb, nc] = [nodes[a]!, nodes[b]!, nodes[c]!]
      const [pa, pb, pc] = [plain[a]!, plain[b]!, plain[c]!]
      nodes.push(computed(() => (na.get() % 2 ? nb.get() : nc.get()) + 1))
      plain.push(() => (pa() % 2 ? pb() : pc()) + 1)
    }
    const shown = nodes.map(() => NaN)
    nodes.forEach((node, i) => watch(() => (shown[i] = node.get())))
    for (let step = 0; step < 20; step++) {
      for (let n = random(3) + 1; n--; ) inputs[random(4)]!.set(random(10))
      if (random(3) === 0) nodes[random(nodes.length)]!.get()
      flush()
      expect(shown).toEqual(plain.map((value) => value()))
    }
  }
})

describe('a computed that is only read from outside', () => {
  /** How many computeds a signal would have to notify. */
  function watchersOf(source: object): number {
    let count = 0
    for (let edge = (source as State<unknown>).subs; edge; edge = edge.nextSub) count++
    return count
  }

  test('is not kept alive by the signals it read', () => {
    const count = signal(1)
    const double = computed(() => count.get() * 2)
    const text = computed(() => `${double.get()}`)
    expect([text.get(), watchersOf(count), watchersOf(double)]).toEqual(['2', 0, 0])
  })

  test('still calculates only when something it read has changed', () => {
    const count = signal(1)
    const other = signal(1)
    let runs = 0
    const list = computed(() => [count.get()])
    const size = computed(() => (runs++, list.get().length))
    size.get()
    other.set(2)
    size.get()
    expect(runs).toBe(1)
    count.set(2)
    expect([size.get(), runs]).toEqual([1, 2])
  })

  test('starts to follow its signals once something watches it, without calculating again', () => {
    const count = signal(1)
    let runs = 0
    const double = computed(() => (runs++, count.get() * 2))
    const plusOne = computed(() => double.get() + 1)
    plusOne.get()
    const seen: number[] = []
    const stop = watch(() => seen.push(plusOne.get()))
    expect(runs).toBe(1)
    count.set(5)
    flush()
    stop()
    expect([seen, watchersOf(count)]).toEqual([[3, 11], 0])
    count.set(6)
    expect(plusOne.get()).toBe(13)
  })
})

test('random graphs that nothing watches always agree too', () => {
  let seed = 7
  const random = (max: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % max

  for (let round = 0; round < 60; round++) {
    const inputs = Array.from({ length: 4 }, () => signal(random(10)))
    const nodes: ReadonlySignal<number>[] = [...inputs]
    const plain: (() => number)[] = inputs.map((input) => () => input.get())
    for (let i = 0; i < 12; i++) {
      const picks = [random(nodes.length), random(nodes.length), random(nodes.length)]
      const [a, b, c] = picks.map((pick) => nodes[pick]!)
      const [pa, pb, pc] = picks.map((pick) => plain[pick]!)
      nodes.push(computed(() => (a!.get() % 2 ? b!.get() : c!.get()) + 1))
      plain.push(() => (pa!() % 2 ? pb!() : pc!()) + 1)
    }
    let stop: (() => void) | undefined
    for (let step = 0; step < 40; step++) {
      inputs[random(4)]!.set(random(10))
      const pick = random(nodes.length)
      expect(nodes[pick]!.get()).toBe(plain[pick]!())
      // Now and then something watches for a while, and leaves.
      if (random(4) === 0) {
        stop?.()
        const watched = nodes[random(nodes.length)]!
        stop = random(2) ? watch(() => watched.get()) : undefined
      }
      if (random(2)) flush()
    }
  }
})

test('unobserved snapshots compare all slots and rebuild dynamic links when observed', () => {
  const branch = signal(true)
  const left = signal<number | undefined>(undefined)
  const right = signal(NaN)
  const value = computed(() => [branch.get() ? left.get() : right.get(), right.get()])
  const initial = value.get()
  const unrelated = signal(0)
  unrelated.set(1)
  expect(value.get()).toBe(initial)
  right.set(-0)
  expect(value.get()).toEqual([undefined, -0])
  branch.set(false)
  expect(value.get()).toEqual([-0, -0])
  const seen: (number | undefined)[][] = []
  const stop = watch(() => seen.push(value.get()))
  left.set(1)
  flush()
  expect(seen).toHaveLength(1)
  right.set(0)
  flush()
  expect(seen).toEqual([[-0, -0], [0, 0]])
  stop()
})

test('consecutive reads observe intervening writes and follow the current branch', () => {
  const branch = signal(true)
  const a = signal(1)
  const b = signal(10)
  const log: number[] = []
  const stop = watch(() => {
    const source = branch.get() ? a : b
    log.push(source.get() + source.get())
  })
  a.set(2)
  flush()
  branch.set(false)
  flush()
  a.set(3)
  flush()
  b.set(12)
  flush()
  stop()
  b.set(15)
  flush()
  expect(log).toEqual([2, 4, 20, 24])
})
