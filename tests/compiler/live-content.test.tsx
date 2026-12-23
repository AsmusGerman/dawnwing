import { describe, expect, test } from 'vitest'
import { component, flush, onCleanup, signal, view, type Renderable } from '../../src'
import { render } from '../helpers'

interface Task {
  id: number
  done: boolean
  title: string
}

/** The two views these tests need. */
const each = <T,>(read: () => T[], key: (item: T) => unknown) => ({ items: view(read, key) })
const when = (read: () => string) => ({ yes: view(() => (read() ? [read()] : [])) })

const task = (done: boolean, title = 'x'): Task[] => [{ id: 1, done, title }]

describe('what a function between tags returns stays current', () => {
  test('text', () => {
    const name = signal('a')
    const { text } = render(() => {
      const it = when(() => name.get())
      return [<it.yes>{(value) => value.get()}</it.yes>, <it.yes>{(value) => `<${value.get()}>`}</it.yes>]
    })
    name.set('b')
    flush()
    expect(text()).toBe('b<b>')
  })

  test('conditions, which keep their content while the answer is the same', () => {
    const tasks = signal(task(false))
    const { host, find } = render(() => {
      const list = each(() => tasks.get(), (item) => item.id)
      return <list.items>{(item) => (item.get().done ? <s>{item.get().title}</s> : <b>{item.get().title}</b>)}</list.items>
    })
    const open = find('b')
    tasks.set(task(false, 'y'))
    flush()
    expect(find('b')).toBe(open)
    expect(host.textContent).toBe('y')
    tasks.set(task(true))
    flush()
    expect(host.querySelector('b')).toBeNull()
    expect(find('s').textContent).toBe('x')
  })

  test('also with a body, whose other statements still run once', () => {
    const tasks = signal(task(false))
    let setups = 0
    let cleaned = 0
    const { host } = render(() => {
      const list = each(() => tasks.get(), (item) => item.id)
      return (
        <list.items>
          {(item) => {
            setups++
            onCleanup(() => cleaned++)
            return item.get().done && <s>done</s>
          }}
        </list.items>
      )
    })
    expect(host.textContent).toBe('')
    tasks.set(task(true))
    flush()
    expect(host.textContent).toBe('done')
    expect([setups, cleaned]).toEqual([1, 0])
  })
})

test('items of an array are live one by one', () => {
  const name = signal('a')
  const { text, find } = render(() => {
    const it = when(() => name.get())
    return <it.yes>{(value) => [<input />, value.get()]}</it.yes>
  })
  const input = find('input')
  name.set('b')
  flush()
  expect(text()).toBe('b')
  expect(find('input')).toBe(input)
})

test('content of a fragment is live and cleaned up', () => {
  const step = signal(0)
  let alive = 0
  const Child = component(() => {
    alive++
    onCleanup(() => alive--)
    return <i>{step.get()}</i>
  })
  const { text, unmount } = render(() => (
    <>
      {step.get()}
      {step.get() % 2 === 0 ? <Child /> : 'odd'}
      {step.get() > 0 && <Child />}
    </>
  ))
  expect([text(), alive]).toEqual(['00', 1])
  step.set(1)
  flush()
  expect([text(), alive]).toEqual(['1odd1', 1])
  step.set(2)
  flush()
  expect([text(), alive]).toEqual(['222', 2])
  unmount()
  expect(alive).toBe(0)
})

test('a condition as children of a component keeps its content', () => {
  const count = signal(1)
  const Box = component<{ children?: Renderable }>(({ children }) => <div>{children}</div>)
  const { find, host } = render(() => <Box>{count.get() > 0 ? <input /> : null}</Box>)
  const input = find('input')
  count.set(2)
  flush()
  expect(find('input')).toBe(input)
  count.set(0)
  flush()
  expect(host.innerHTML).toBe('<div></div>')
})

test('type-only wrappers preserve static children and live reads', () => {
  const name = signal('first')
  const { text } = render(() => {
    const List = view(() => [1], (id) => id)
    return <List>{() => [('label' as const) satisfies string, name.get()! as string]}</List>
  })
  expect(text()).toBe('labelfirst')
  name.set('second')
  flush()
  expect(text()).toBe('labelsecond')
})

test('typed inline handlers are lazy and keep dynamic siblings live', () => {
  const count = signal(0)
  const { text, find } = render(() => (
    <button title={'save' as const} onClick={(() => count.set(count.get() + 1)) satisfies () => void}>
      {42 as const}{count.get()}
    </button>
  ))
  const button = find<HTMLButtonElement>('button')
  expect(button.title).toBe('save')
  expect(text()).toBe('420')
  button.click()
  flush()
  expect(text()).toBe('421')
})
