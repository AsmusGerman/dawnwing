import { describe, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest'
import { component, computed, each, effect, flush, match, onCleanup, selector, signal, view, when, type ReadonlySignal } from '../../src'
import { render } from '../helpers'

describe('each', () => {
  test('shows its items, or empty', () => {
    const names = signal<string[]>([])
    const { text } = render(() => {
      const list = each(() => names.get(), (name) => name)
      return [<list.items>{(name) => <i>{name.get()}</i>}</list.items>, <list.empty>none</list.empty>]
    })
    expect(text()).toBe('none')
    names.set(['a', 'b'])
    flush()
    expect(text()).toBe('ab')
  })
})

describe('when', () => {
  interface User {
    name: string
  }

  test('gives the value that exists, and keeps its content while there is one', () => {
    const user = signal<User | null>(null)
    const { text, find } = render(() => {
      const session = when(() => user.get())
      return (
        <div>
          <session.no>log in</session.no>
          <session.yes>
            {(it) => {
              expectTypeOf(it).toEqualTypeOf<ReadonlySignal<User>>()
              // Must never run with null, not even just before it is removed.
              return [<input />, it.get().name]
            }}
          </session.yes>
        </div>
      )
    })
    expect(text()).toBe('log in')
    user.set({ name: 'Ana' })
    flush()
    const input = find('input')
    user.set({ name: 'Beto' })
    flush()
    expect(find('input')).toBe(input)
    user.set(null)
    flush()
    expect(text()).toBe('log in')
  })

  test('one source can be placed many times', () => {
    const open = signal(true)
    const { text } = render(() => {
      const menu = when(() => open.get())
      return [<menu.yes>1</menu.yes>, <menu.yes>2</menu.yes>, <menu.no>3</menu.no>]
    })
    expect(text()).toBe('12')
    open.set(false)
    flush()
    expect(text()).toBe('3')
  })
})

describe('match', () => {
  test('shows the active case, and only accepts possible ones', () => {
    type Tab = 'info' | 'reviews' | 'other'
    const tab = signal<Tab>('info')
    const { text } = render(() => {
      const current = match(() => tab.get(), 'info', 'reviews')
      // @ts-expect-error not a tab
      match(() => tab.get(), 'price')
      return [<current.info>Info</current.info>, <current.reviews>Reviews</current.reviews>]
    })
    expect(text()).toBe('Info')
    tab.set('reviews')
    flush()
    expect(text()).toBe('Reviews')
    tab.set('other')
    flush()
    expect(text()).toBe('')
  })
})

describe('what a source reads', () => {
  test('is calculated once per change, however many of its views are shown', () => {
    const value = signal('a')
    const runs = { each: 0, when: 0, match: 0 }
    render(() => {
      const list = each(() => (runs.each++, [value.get()]), (item) => item)
      const some = when(() => (runs.when++, value.get()))
      const one = match(() => (runs.match++, value.get()), 'a', 'b', 'c')
      return [<list.items>x</list.items>, <list.empty>x</list.empty>, <some.yes>x</some.yes>, <some.no>x</some.no>, <one.a />, <one.b />]
    })
    expect(runs).toEqual({ each: 1, when: 1, match: 1 })
    value.set('b')
    flush()
    expect(runs).toEqual({ each: 2, when: 2, match: 2 })
  })

  test('may be the same array with other items, when another signal says that it changed', () => {
    const items = ['a']
    const version = signal(1)
    const { text } = render(() => {
      const list = each(() => (version.get(), items), (item) => item)
      return <list.items>{(item) => item.get()}</list.items>
    })
    items.push('b')
    version.set(2)
    flush()
    expect(text()).toBe('ab')
  })
})

describe('selector', () => {
  test('answers outside of the page too: at once, and without remembering the key', () => {
    const selected = signal(1)
    let isSelected!: (key: number) => boolean
    render(() => void (isSelected = selector(() => selected.get())))
    const remember = vi.spyOn(Map.prototype, 'set')
    onTestFinished(() => remember.mockRestore())
    expect([isSelected(1), isSelected(2)]).toEqual([true, false])
    selected.set(2)
    expect([isSelected(1), isSelected(2)]).toEqual([false, true])
    expect(remember).not.toHaveBeenCalled()
  })

  test('is right inside a computed that nothing watches', () => {
    const selected = signal(1)
    let isSelected!: (key: number) => boolean
    render(() => void (isSelected = selector(() => selected.get())))
    const label = computed(() => (isSelected(2) ? 'on' : 'off'))
    expect(label.get()).toBe('off')
    selected.set(2)
    flush()
    expect(label.get()).toBe('on')

    // And keeps following when it is shown later.
    const { text } = render(() => <p>{label.get()}</p>)
    selected.set(3)
    flush()
    expect(text()).toBe('off')
    selected.set(2)
    flush()
    expect(text()).toBe('on')
  })

  test('updates only the two rows that change', () => {
    const selected = signal(1)
    const numbers = signal(Array.from({ length: 50 }, (_, i) => i))
    let runs = 0
    const { host } = render(() => {
      const isSelected = selector(() => selected.get())
      const list = each(() => numbers.get(), (n) => n)
      return (
        <ul>
          <list.items>
            {(n) => {
              effect(() => void (isSelected(n.get()), runs++))
              return <li class={isSelected(n.get()) ? 'on' : null}>{n.get()}</li>
            }}
          </list.items>
        </ul>
      )
    })
    const shown = () => [...host.querySelectorAll('.on')].map((row) => row.textContent)
    expect(shown()).toEqual(['1'])
    runs = 0
    selected.set(7)
    flush()
    expect([shown(), runs]).toEqual([['7'], 2])

    // Rows that leave and come back still know.
    numbers.set([])
    flush()
    selected.set(3)
    flush()
    numbers.set([3, 7])
    flush()
    expect(shown()).toEqual(['3'])
  })
})

test('a source of your own is just an object with views', () => {
  /** Whether the browser is online. */
  function connection() {
    const isOnline = signal(true)
    const listen = (name: string, value: boolean) => {
      const listener = () => isOnline.set(value)
      addEventListener(name, listener)
      onCleanup(() => removeEventListener(name, listener))
    }
    listen('online', true)
    listen('offline', false)
    return {
      up: view(() => (isOnline.get() ? [true] : [])),
      down: view(() => (isOnline.get() ? [] : [true])),
    }
  }
  const { text } = render(
    component(() => {
      const network = connection()
      return [<network.up>online</network.up>, <network.down>offline</network.down>]
    }),
  )
  dispatchEvent(new Event('offline'))
  flush()
  expect(text()).toBe('offline')
})
