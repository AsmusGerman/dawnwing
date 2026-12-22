import { describe, expect, expectTypeOf, test } from 'vitest'
import {
  component,
  createContext,
  flush,
  inject,
  isSignal,
  mount,
  onCleanup,
  onMount,
  provide,
  signal,
  view,
  type ReadonlySignal,
  type Renderable,
} from '../../src'
import { createHost, render } from '../helpers'

describe('props', () => {
  test('are signals that stay current when destructured', () => {
    const count = signal(1)
    let setups = 0
    const Label = component<{ value: number; unit?: string }>(({ value, unit }) => {
      setups++
      expectTypeOf(unit).toEqualTypeOf<ReadonlySignal<string | undefined>>()
      return <b>{`${value.get()}${unit.get() ?? ''} `}</b>
    })
    const { text } = render(() => [
      <Label value={count.get()} unit="px" />,
      <Label value={count} />,
      <Label value={count.get() * 2} />,
    ])
    expect(text()).toBe('1px 1 2 ')
    count.set(5)
    flush()
    expect(text()).toBe('5px 5 10 ')
    expect(setups).toBe(3)
  })

  test('event props are functions, but names like "online" are ordinary props', () => {
    const calls: string[] = []
    const Status = component<{ online: boolean; onChange: (value: string) => void }>(({ online, onChange }) => {
      expect(isSignal(online)).toBe(true)
      onChange(String(online.get()))
      return null
    })
    render(() => <Status online onChange={(value) => calls.push(value)} />)
    expect(calls).toEqual(['true'])
  })

  test('are checked by TypeScript', () => {
    const Item = component<{ id: number; onAdd: (id: number) => void }>(() => null)
    const check = () => [
      // @ts-expect-error wrong type
      <Item id="1" onAdd={() => {}} />,
      // @ts-expect-error missing
      <Item onAdd={() => {}} />,
      // @ts-expect-error misspelled
      <Item idd={1} id={1} onAdd={() => {}} />,
      <Item id={1} onAdd={(id) => id.toFixed()} />,
    ]
    expect(check).toBeTypeOf('function')
  })
})

describe('children', () => {
  const Box = component<{ children?: Renderable }>(({ children }) => <div>{children}</div>)

  test('stay reactive when destructured', () => {
    const count = signal(1)
    const { host } = render(() => <Box>{count.get()}</Box>)
    count.set(2)
    flush()
    expect(host.innerHTML).toBe('<div>2</div>')
  })

  test('see what their new parent provides', () => {
    const Theme = createContext<string>('theme')
    const Dark = component<{ children?: Renderable }>(({ children }) => {
      provide(Theme, 'dark')
      return <Box>{children}</Box>
    })
    const Leaf = component(() => <i>{inject(Theme)} </i>)
    const { text } = render(
      () => [<Leaf />, <Dark><Leaf /></Dark>],
      () => provide(Theme, 'light'),
    )
    expect(text()).toBe('light dark ')
  })

  test('are only created if they are shown', () => {
    let created = 0
    const Child = component(() => (created++, null))
    const Hidden = component<{ children?: Renderable }>(() => 'hidden')
    render(() => <Hidden><Child /></Hidden>)
    expect(created).toBe(0)
  })

  test('can be a function, also when handed over to a view', () => {
    type Render = (name: ReadonlySignal<string>) => Renderable
    const names = signal(['a', 'b'])
    let rendered = 0
    const Names = component<{ children: Render }>((props) => {
      const Each = view(() => names.get(), (name) => name)
      return <Each>{props.children}</Each>
    })
    const Outer = component<{ children: Render }>((props) => <Names>{props.children}</Names>)
    const { text } = render(() => <Outer>{(name) => (rendered++, <i>{name.get()}</i>)}</Outer>)
    names.set(['b', 'a', 'c'])
    flush()
    expect(text()).toBe('bac')
    expect(rendered).toBe(3)
  })
})

describe('lifecycle', () => {
  test('onMount runs when the page is ready, children first, and cleans up', () => {
    const log: string[] = []
    const Child = component(() => {
      onMount(() => {
        log.push('child')
        onCleanup(() => log.push('child cleaned'))
      })
      return <i id="child" />
    })
    const { unmount } = render(
      component(() => {
        onMount(() => log.push(`parent sees child: ${document.getElementById('child') !== null}`))
        return <p><Child /></p>
      }),
    )
    expect(log).toEqual([])
    flush()
    expect(log).toEqual(['child', 'parent sees child: true'])
    unmount()
    expect(log.at(-1)).toBe('child cleaned')
  })

  test('onMount does not run for a component that is already gone', () => {
    let mounted = false
    const { unmount } = render(component(() => (onMount(() => (mounted = true)), null)))
    unmount()
    flush()
    expect(mounted).toBe(false)
  })

  test('what setup reads does not make the parent render again', () => {
    const count = signal(0)
    let setups = 0
    const Child = component(() => (setups++, count.get(), null))
    render(() => <p>{[<Child />]}{() => <Child />}</p>)
    count.set(1)
    flush()
    expect(setups).toBe(2)
  })

  test('a failing setup leaves nothing in the page and nothing running', () => {
    const host = createHost()
    let cleaned = false
    const Broken = component(() => {
      onCleanup(() => (cleaned = true))
      throw new Error('broken')
    })
    expect(() => mount(() => <p><Broken /></p>, host)).toThrow('broken')
    expect(cleaned).toBe(true)
    expect(host.childNodes.length).toBe(0)
  })
})
