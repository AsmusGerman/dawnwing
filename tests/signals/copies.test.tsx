import { expect, onTestFinished, test } from 'vitest'
import * as here from '../../src'
import type { State } from '../../src/signals/signals'
import { createHost, render } from '../helpers'

/** A second copy of the library, as another widget on the page would bring. */
const there = (await import('../../src/index.ts?copy' as string)) as typeof here

/** Each copy applies its own updates, and those may change something in the other. */
function flushBoth(): void {
  for (const copy of [there, here, there, here]) copy.flush()
}

const watchersOf = (source: object) => ((source as State<unknown>).subs ? 'watched' : 'free')

test('the copies are really two', () => {
  expect(there.signal).not.toBe(here.signal)
})

test('a signal of another copy updates the page, and is let go afterwards', async () => {
  const count = there.signal(1)
  const double = there.computed(() => count.get() * 2)
  const { text, unmount } = render(() => <p>{count.get()} {double.get()}</p>)
  expect(text()).toBe('1 2')
  count.set(2)
  // Without flush, to see that it also happens by itself.
  await new Promise((resolve) => setTimeout(resolve))
  expect(text()).toBe('2 4')
  unmount()
  expect([watchersOf(count), watchersOf(double)]).toEqual(['free', 'free'])
})

test('it can be passed as a prop, or shown directly', () => {
  const name = there.signal('Ana')
  const Hello = here.component<{ name: string }>(({ name }) => <b>{name.get()}</b>)
  const { text } = render(() => <p><Hello name={name} /> {name}</p>)
  expect(text()).toBe('Ana Ana')
  name.set('Beto')
  flushBoth()
  expect(text()).toBe('Beto Beto')
})

test('computeds can go back and forth between copies', () => {
  const count = here.signal(1)
  const double = there.computed(() => count.get() * 2)
  const text = here.computed(() => `${double.get()}!`)
  expect(text.get()).toBe('2!')
  count.set(2)
  expect(text.get()).toBe('4!')

  const seen: string[] = []
  onTestFinished(here.createScope(() => here.effect(() => void seen.push(text.get()))))
  count.set(3)
  flushBoth()
  expect(seen).toEqual(['4!', '6!'])
})

test('an effect inside an effect of another copy gets its own updates', () => {
  const outer = here.signal(0)
  const inner = here.signal(0)
  const runs = { outer: 0, inner: 0 }
  const stop = here.createScope(() =>
    here.effect(() => {
      outer.get()
      runs.outer++
      here.onCleanup(there.createScope(() => there.effect(() => void (inner.get(), runs.inner++))))
    }),
  )
  onTestFinished(stop)
  inner.set(1)
  flushBoth()
  expect(runs).toEqual({ outer: 1, inner: 2 })
})

test('an effect can read the property of an element of another copy', () => {
  there.defineElement('other-counter', there.component<{ count: number }>(({ count }) => () => count.get()), {
    props: { count: { from: Number, default: 0 } },
  })
  const element = document.createElement('other-counter') as HTMLElement & { count: number }
  createHost().append(element)
  const seen: number[] = []
  onTestFinished(here.createScope(() => here.effect(() => void seen.push(element.count))))
  element.setAttribute('count', '3')
  flushBoth()
  expect([seen, element.textContent]).toEqual([[0, 3], '3'])
})

test('errors arrive too, and so does what comes after them', () => {
  const count = there.signal(0)
  const checked = there.computed(() => {
    if (count.get() === 1) throw new Error('one')
    return count.get()
  })
  const seen: unknown[] = []
  onTestFinished(
    here.createScope(() =>
      here.effect(() => {
        try {
          seen.push(checked.get())
        } catch (error) {
          seen.push((error as Error).message)
        }
      }),
    ),
  )
  for (const next of [1, 2]) {
    count.set(next)
    flushBoth()
  }
  expect(seen).toEqual([0, 'one', 2])
})

test('an observed foreign dependency is invalidated by the writing copy', () => {
  const count = there.signal(1)
  const double = here.computed(() => count.get() * 2)
  const seen: number[] = []
  const stop = here.createScope(() => here.effect(() => void seen.push(double.get())))
  onTestFinished(stop)
  count.set(5)
  expect(count.get()).toBe(5)
  expect(double.get()).toBe(2)
  here.flush()
  expect(seen).toEqual([2])
  there.flush()
  expect(double.get()).toBe(10)
  here.flush()
  expect(seen).toEqual([2, 10])
  stop()
  expect(watchersOf(count)).toBe('free')
})
