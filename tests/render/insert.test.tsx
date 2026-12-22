import { describe, expect, test } from 'vitest'
import { component, flush, onCleanup, signal, type Renderable } from '../../src'
import { render } from '../helpers'

describe('content between tags', () => {
  test('shows text, numbers, arrays and fragments, and nothing for booleans and null', () => {
    const { host } = render(() => (
      <p>
        {'a'}
        {1}
        {[<b>2</b>, ['3', null]]}
        {
          <>
            <i>4</i>
            {true}
            {false}
            {undefined}
          </>
        }
        {0}
      </p>
    ))
    // The compiler marks positions between other content with empty comments.
    expect(host.innerHTML.replaceAll('<!---->', '')).toBe('<p>a1<b>2</b>3<i>4</i>0</p>')
  })

  test('updates in place, with get() or with the signal itself', () => {
    const name = signal('Ana')
    const { text, find } = render(() => (
      <p>
        <b>{name.get()}</b>/{name}/{name.get().length}
      </p>
    ))
    const node = find('b').firstChild
    name.set('Beto')
    flush()
    expect(text()).toBe('Beto/Beto/4')
    expect(find('b').firstChild).toBe(node)
  })

  test('does not treat text as HTML', () => {
    const { host } = render(() => <p>{'<img src=x>'}</p>)
    expect(host.querySelector('img')).toBeNull()
  })

  test('can change between every kind of content, in every position', () => {
    const value = signal<Renderable>('')
    const { text } = render(() => (
      <div>
        <p>{value.get()}</p>
        <p>
          {value.get()}
          {value.get()}
        </p>
        <p>x{value.get()}y</p>
      </div>
    ))
    const steps: [Renderable, string][] = [
      ['a', 'a'],
      ['', ''],
      [null, ''],
      [5, '5'],
      [['b', 'c'], 'bc'],
      [[], ''],
      ['d', 'd'],
      [false, ''],
      [[['e'], [null, 1]], 'e1'],
      [signal('s'), 's'],
      [() => 'f', 'f'],
      ['', ''],
    ]
    for (const [next, shown] of steps) {
      value.set(next)
      flush()
      expect(text()).toBe(`${shown}${shown}${shown}x${shown}y`)
    }
  })

  test('a condition keeps its content while the answer is the same', () => {
    const count = signal(1)
    const { find, host } = render(() => <div>{count.get() > 0 ? <input /> : null}</div>)
    const input = find('input')
    count.set(2)
    flush()
    expect(find('input')).toBe(input)
    count.set(0)
    flush()
    expect(host.innerHTML).toBe('<div></div>')
  })

  test('replaced content is cleaned up', () => {
    let alive = 0
    const Child = component(() => {
      alive++
      onCleanup(() => alive--)
      return <i />
    })
    const step = signal(0)
    const { unmount } = render(() => <p>{step.get() % 2 === 0 ? <Child /> : 'text'}</p>)
    for (let i = 1; i < 6; i++) {
      step.set(i)
      flush()
      expect(alive).toBe(i % 2 === 0 ? 1 : 0)
    }
    unmount()
    expect(alive).toBe(0)
  })

  test('nothing runs after unmount', () => {
    const count = signal(0)
    let runs = 0
    const { unmount, host } = render(() => (
      <p class={(runs++, `c${count.get()}`)}>{(runs++, count.get())}</p>
    ))
    unmount()
    runs = 0
    count.set(1)
    flush()
    expect(runs).toBe(0)
    expect(host.childNodes.length).toBe(0)
  })
})
