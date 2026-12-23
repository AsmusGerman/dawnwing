import { describe, expect, test, vi } from 'vitest'
import { component, flush, forwardProps, signal, type Renderable } from '../../src'
import { render } from '../helpers'

describe('attributes', () => {
  test('set, update and remove', () => {
    const on = signal(true)
    const { find } = render(() => (
      <button
        class={on.get() ? 'on' : null}
        classList={{ big: on.get(), 'a b': !on.get() }}
        disabled={on.get()}
        title={on.get() ? 'yes' : undefined}
        aria-pressed={on.get()}
        data-state={on.get() && 'on'}
        style={{ color: on.get() ? 'red' : null, 'font-size': '10px', '--gap': '1px' }}
      />
    ))
    const button = find<HTMLButtonElement>('button')
    expect(button.className).toBe('on big')
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.style.cssText).toContain('color: red')
    expect(button.style.fontSize).toBe('10px')
    expect(button.style.getPropertyValue('--gap')).toBe('1px')

    on.set(false)
    flush()
    expect([...button.classList].sort()).toEqual(['a', 'b'])
    expect(button.disabled).toBe(false)
    expect(button.hasAttribute('title')).toBe(false)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.hasAttribute('data-state')).toBe(false)
    expect(button.style.color).toBe('')
  })

  test('take numbers where HTML has text', () => {
    const amount = signal(5)
    const { find } = render(() => <input id={7} type="range" min={-10} max={10} value={amount.get()} />)
    const input = find<HTMLInputElement>('input')
    expect([input.id, input.min, input.value]).toEqual(['7', '-10', '5'])
    amount.set(-2)
    flush()
    expect(input.value).toBe('-2')
    // @ts-expect-error signals must be read
    void (() => <input value={amount} />)
  })

  test('creates SVG elements that work', () => {
    const size = signal(5)
    const Shape = component(() => <circle r={size.get()} class="dot" />)
    const { find } = render(() => (
      <svg>
        <Shape />
      </svg>
    ))
    const circle = find<SVGCircleElement>('circle')
    expect(circle).toBeInstanceOf(SVGCircleElement)
    size.set(9)
    flush()
    expect(circle.r.baseVal.value).toBe(9)
  })

  test('a signal instead of a value is a type error, and explained at runtime', () => {
    const title = signal('x')
    // @ts-expect-error signals must be read
    const App = () => <p title={title} />
    expect(() => render(App)).toThrow('Read it: title={value.get()}')
  })

  test('unknown tags and wrong attribute types are type errors', () => {
    const check = () => [
      // @ts-expect-error no such tag
      <buton />,
      // @ts-expect-error not a boolean
      <button disabled="yes" />,
      // @ts-expect-error CSS names only
      <p style={{ fontSize: '1px' }} />,
      // @ts-expect-error not a function
      <button onClick="alert()" />,
      <label for="name" tabindex={1} aria-label="ok" />,
      <img width={10} srcset="a" loading="lazy" />,
      <my-element anything={{ goes: true }} />,
    ]
    expect(check).toBeTypeOf('function')
  })
})

describe('events and refs', () => {
  test('currentTarget is the element with the listener', () => {
    const seen: string[] = []
    const { find } = render(() => (
      <button onClick={(event) => seen.push(event.currentTarget.tagName, typeof event.clientX)}>
        <i>icon</i>
      </button>
    ))
    find('i').click()
    expect(seen).toEqual(['BUTTON', 'number'])
  })

  test('on: listens to custom events, and ref gives the element', () => {
    const listener = vi.fn()
    let element: HTMLElement | undefined
    render(() => <section ref={(it) => (element = it)} on:my-event={listener} />)
    element!.dispatchEvent(new CustomEvent('my-event'))
    expect(listener).toHaveBeenCalledOnce()
  })
})

describe('spread', () => {
  test('applies props of every kind, and keeps them current', () => {
    const name = signal('one')
    const clicks: string[] = []
    const Field = component<{ size: number; id: string; title: string; class: string; onClick: () => void; children?: string }>(
      ({ size, ...rest }) => (
        <button data-size={size.get()} type="button" {...forwardProps(rest)}>
          !
        </button>
      ),
    )
    const Plain = component<{ title: string; children?: string }>((props) => <p {...forwardProps(props)} />)
    const { find } = render(() => (
      <div>
        <Field size={3} id="field" title={name.get()} class={name} onClick={() => clicks.push(name.get())} />
        <Plain title="t">{name.get()}</Plain>
      </div>
    ))
    const button = find<HTMLButtonElement>('button')
    name.set('two')
    flush()
    expect([button.id, button.title, button.className, button.type]).toEqual(['field', 'two', 'two', 'button'])
    expect(button.dataset.size).toBe('3')
    expect(button.hasAttribute('size')).toBe(false)
    expect(find('p').textContent).toBe('two')
    button.click()
    expect(clicks).toEqual(['two'])
  })

  test('a change to one prop leaves the others alone', () => {
    const title = signal('one')
    const Box = component<{ title: string; lang: string; style: string; onClick: () => void; children?: Renderable }>(
      (props) => <div {...forwardProps(props)} />,
    )
    const { find } = render(() => (
      <Box title={title.get()} lang="es" style="color: red" onClick={() => {}}>
        <input />
      </Box>
    ))
    const box = find('div')
    const input = find('input')
    const touched = vi.spyOn(box, 'addEventListener')
    const observer = new MutationObserver(() => {})
    observer.observe(box, { attributes: true, childList: true, subtree: true })
    title.set('two')
    flush()
    expect(observer.takeRecords().map((record) => record.attributeName)).toEqual(['title'])
    expect(touched).not.toHaveBeenCalled()
    // What the user typed in it would be lost with a new one.
    expect(find('input')).toBe(input)
  })

  test('replaces a listener, and removes one that is gone', () => {
    const seen: string[] = []
    const props = signal<{ onClick?: () => void }>({ onClick: () => seen.push('first') })
    const { find } = render(() => <button {...props.get()} />)
    find('button').click()
    props.set({ onClick: () => seen.push('second') })
    flush()
    find('button').click()
    props.set({})
    flush()
    find('button').click()
    expect(seen).toEqual(['first', 'second'])
  })

  test('children that appear and disappear', () => {
    const props = signal<{ children?: string }>({})
    const { find } = render(() => <p {...props.get()} />)
    props.set({ children: 'here' })
    flush()
    expect(find('p').textContent).toBe('here')
    props.set({})
    flush()
    expect(find('p').textContent).toBe('')
  })
})
