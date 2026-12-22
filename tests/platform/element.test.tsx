import { describe, expect, expectTypeOf, test } from 'vitest'
import { component, defineElement, each, flush, onCleanup, onMount, signal, type Renderable } from '../../src'
import { captureReportedErrors, createHost, render } from '../helpers'

let count = 0
/** A tag name can only be defined once per page, so each test gets its own. */
const newTag = () => `test-element-${count++}`

const settle = async () => {
  await Promise.resolve()
  flush()
}

interface CounterProps {
  start: number
  label?: string
  maxSize?: number
  isOpen?: boolean
  tags?: string[]
}

const Counter = component<CounterProps>(({ start, label, maxSize, isOpen, tags }) => (
  <p>{[label.get(), start.get(), maxSize.get(), isOpen.get(), tags.get()?.join('+')].join(' ')}</p>
))

const counterProps = {
  start: { from: Number, default: 0 },
  label: String,
  maxSize: Number,
  isOpen: Boolean,
  tags: JSON.parse,
}

describe('props', () => {
  test('come from attributes in plain HTML, with defaults, and follow changes', () => {
    const tag = newTag()
    defineElement(tag, Counter, { props: counterProps })
    const host = createHost()
    host.innerHTML = `<${tag} label="A" max-size="3" is-open tags='["x","y"]'></${tag}><${tag}></${tag}>`
    const [full, empty] = [...host.children]
    expect(full!.textContent).toBe('A 0 3 true x+y')
    expect(empty!.textContent).toBe(' 0  false ')

    full!.setAttribute('start', '5')
    full!.removeAttribute('is-open')
    full!.removeAttribute('label')
    flush()
    expect(full!.textContent).toBe(' 5 3 false x+y')
  })

  test('can be properties, also when set before the element is defined', () => {
    const tag = newTag()
    const host = createHost()
    const early = document.createElement(tag) as HTMLElement & CounterProps
    early.tags = ['early']
    host.append(early)

    const Element = defineElement(tag, Counter, { props: counterProps })
    expect(early.textContent).toContain('early')

    const element = new Element()
    expectTypeOf(element.start).toEqualTypeOf<number>()
    element.start = 9
    element.tags = ['a']
    host.append(element)
    expect(element.textContent).toBe(' 9  false a')
    element.tags = undefined
    flush()
    expect(element.tags).toBeUndefined()
    expect(element.textContent).toBe(' 9  false ')
  })

  test('that are required need a default, and all are checked', () => {
    const check = () => {
      // @ts-expect-error start is required
      defineElement('x-a', Counter)
      // @ts-expect-error start has no default
      defineElement('x-a', Counter, { props: { start: Number } })
      // @ts-expect-error label is not a number
      defineElement('x-a', Counter, { props: { start: { from: Number, default: 0 }, label: Number } })
      // @ts-expect-error no such prop
      defineElement('x-a', Counter, { props: { start: { from: Number, default: 0 }, size: Number } })
      defineElement('x-a', component(() => null))
    }
    expect(check).toBeTypeOf('function')
  })

  test('that cannot be read are explained', () => {
    const errors = captureReportedErrors()
    const tag = newTag()
    defineElement(tag, Counter, { props: counterProps })
    createHost().innerHTML = `<${tag} tags="oops"></${tag}>`
    expect(errors).toEqual([`[dawnwing] <${tag}> cannot read its attribute tags="oops".`])
  })
})

test('event props become DOM events that bubble', () => {
  const tag = newTag()
  const Shop = component<{ onItemAdd: (item: { id: number }) => void }>(({ onItemAdd }) => (
    <button onClick={() => onItemAdd({ id: 7 })}>add</button>
  ))
  defineElement(tag, Shop)
  const host = createHost()
  host.innerHTML = `<${tag}></${tag}>`
  const received: unknown[] = []
  host.addEventListener('item-add', (event) => received.push((event as CustomEvent).detail))
  host.querySelector('button')!.click()
  expect(received).toEqual([{ id: 7 }])
})

describe('life in the page', () => {
  function defineTracked() {
    const tag = newTag()
    const log: string[] = []
    const Box = component<{ children?: Renderable }>(({ children }) => {
      log.push('setup')
      onMount(() => log.push('mounted'))
      onCleanup(() => log.push('cleaned'))
      return <section>[{children}]</section>
    })
    defineElement(tag, Box)
    return { tag, log }
  }

  test('keeps what was inside as children, and moving does not restart it', async () => {
    const { tag, log } = defineTracked()
    const host = createHost()
    host.innerHTML = `<${tag}><b>hi</b> there</${tag}><aside></aside>`
    const element = host.querySelector(tag)!
    const bold = element.querySelector('b')
    expect(element.innerHTML).toContain('<section>')
    expect(element.textContent).toBe('[hi there]')

    host.querySelector('aside')!.append(element)
    await settle()
    expect(element.textContent).toBe('[hi there]')
    expect(element.querySelector('b')).toBe(bold)
    expect(log).toEqual(['setup', 'mounted'])
  })

  test('stops when removed, and works again when it returns', async () => {
    const { tag, log } = defineTracked()
    const host = createHost()
    host.innerHTML = `<${tag}><b>hi</b></${tag}>`
    const element = host.firstElementChild!
    await settle()
    element.remove()
    await settle()
    expect(log).toEqual(['setup', 'mounted', 'cleaned'])
    expect(element.innerHTML).toBe('<b>hi</b>')
    host.append(element)
    await settle()
    expect(element.textContent).toBe('[hi]')
    expect(log.filter((entry) => entry === 'setup').length).toBe(2)
  })

  test('works inside dawnwing components, also as a row that moves', async () => {
    let setups = 0
    const Label = component<{ tags?: string[]; onPick: (text: string) => void }>(({ tags, onPick }) => {
      setups++
      return <button onClick={() => onPick(tags.get()![0]!)}>{tags.get()?.join('+')} </button>
    })
    defineElement('test-label', Label, { props: { tags: JSON.parse } })

    const names = signal(['a', 'b', 'c'])
    const picked: string[] = []
    const { text, find } = render(() => {
      const list = each(() => names.get(), (name) => name)
      return (
        <list.items>
          {(name) => <test-label tags={[name.get(), '!']} on:pick={(event: CustomEvent) => picked.push(event.detail)} />}
        </list.items>
      )
    })
    expect(text()).toBe('a+! b+! c+! ')
    names.set(['c', 'a', 'b'])
    await settle()
    expect(text()).toBe('c+! a+! b+! ')
    expect(setups).toBe(3)
    find('button').click()
    expect(picked).toEqual(['c'])
  })
})
