import { describe, expect, test } from 'vitest'
import { component, effect, flush, onCleanup, signal, view, type Props } from '../../src'
import { rowsThatStay } from '../../src/render/moves'
import { captureReportedErrors, render } from '../helpers'

interface Item {
  id: number
  name: string
}

const letters = (names: string): Item[] => [...names].map((name) => ({ id: name.charCodeAt(0), name }))

describe('view', () => {
  test('keeps rows, their DOM state and focus when the list changes', () => {
    const items = signal(letters('ab'))
    const { find, text } = render(() => {
      const List = view(() => items.get(), (item) => item.id)
      return (
        <ul>
          <List>
            {(item) => (
              <li>
                <input />
                {item.get().name}
              </li>
            )}
          </List>
        </ul>
      )
    })
    const input = find<HTMLInputElement>('input')
    input.value = 'typed'
    input.focus()

    items.set([{ id: 97, name: 'A!' }, ...letters('bc')])
    flush()
    expect(text()).toBe('A!bc')
    expect(document.activeElement).toBe(input)
    expect(input.isConnected).toBe(true)
    expect(input.value).toBe('typed')
  })

  test('moves only what must move', async () => {
    const numbers = Array.from({ length: 100 }, (_, i) => i)
    const items = signal(numbers)
    const { find } = render(() => {
      const List = view(() => items.get(), (n) => n)
      return (
        <ul>
          <List>{(n) => <li>{n.get()}</li>}</List>
        </ul>
      )
    })
    const observer = new MutationObserver(() => {})
    observer.observe(find('ul'), { childList: true })
    const swapped = [...numbers]
    swapped[1] = 98
    swapped[98] = 1
    items.set(swapped)
    flush()
    const added = observer.takeRecords().filter((record) => record.addedNodes.length > 0)
    expect(added.length).toBe(2)
  })

  test('gives each row its index', () => {
    const items = signal(letters('abc'))
    const { text } = render(() => {
      const List = view(() => items.get(), (item) => item.id)
      return <List>{(item, index) => <i>{`${index.get()}${item.get().name} `}</i>}</List>
    })
    items.set(letters('ca'))
    flush()
    expect(text()).toBe('0c 1a ')
  })

  test('fixed content is created for each row, and stays reactive', () => {
    const count = signal(2)
    const word = signal('hi')
    const { text } = render(() => {
      const Repeat = view(() => Array.from({ length: count.get() }))
      return (
        <p>
          <Repeat>{word.get()}</Repeat>|
          <Repeat>
            <b>{word.get()}</b>
          </Repeat>
        </p>
      )
    })
    expect(text()).toBe('hihi|hihi')
    word.set('yo')
    count.set(3)
    flush()
    expect(text()).toBe('yoyoyo|yoyoyo')
  })

  test('what a row reads while it is created does not make the list run again', () => {
    const other = signal(0)
    let listRuns = 0
    render(() => {
      const List = view(() => (listRuns++, letters('ab')), (item) => item.id)
      return <List>{() => `${other.get()}`}</List>
    })
    other.set(1)
    flush()
    expect(listRuns).toBe(1)
  })

  test('explains duplicate keys', () => {
    const errors = captureReportedErrors()
    const items = signal(letters('a'))
    const { text } = render(() => {
      const List = view(() => items.get(), (item) => item.id)
      return <List>{(item) => <i>{item.get().name}</i>}</List>
    })
    items.set(letters('aa'))
    flush()
    expect(errors).toEqual(['[dawnwing] Two items have the key 97. Keys must be unique within a list.'])
    expect(text()).toBe('a')
  })

  test('a row that fails leaves nothing behind, and the list recovers', () => {
    const errors = captureReportedErrors()
    let alive = 0
    const Row = component<{ item: Item }>(({ item }) => {
      alive++
      onCleanup(() => alive--)
      if (item.get().name === 'x') throw new Error('bad row')
      return <i>{item.get().name}</i>
    })
    const items = signal(letters('ab'))
    const { text } = render(() => {
      const List = view(() => items.get(), (item) => item.id)
      return <List>{(item) => <Row item={item} />}</List>
    })
    items.set(letters('acx'))
    flush()
    expect(errors).toEqual(['bad row'])
    expect([text(), alive]).toEqual(['', 0])
    items.set(letters('de'))
    flush()
    expect([text(), alive]).toEqual(['de', 2])
  })
})

/** Every kind of row: one node, several nodes, and content that itself changes. */
const Row = component(({ item, onAlive }: Props<{ item: Toggle; onAlive: (change: number) => void }>) => {
  onAlive(1)
  onCleanup(() => onAlive(-1))
  const On = view(() => (item.get().isOn ? [1] : []))
  const Off = view(() => (item.get().isOn ? [] : [1]))
  const sign = (
    <>
      <On>+</On>
      <Off>
        <i>-</i>
      </Off>
    </>
  )
  switch (item.get().id % 3) {
    case 0:
      return <p>{`${item.get().id}${item.get().isOn ? '+' : '-'}`}</p>
    case 1:
      return [<b>{item.get().id}</b>, sign]
    default:
      return [item.get().id, () => (item.get().isOn ? '+' : <i>-</i>)]
  }
})

interface Toggle {
  id: number
  isOn: boolean
}

test('any sequence of changes gives the right page, without rebuilding or leaking rows', () => {
  let seed = 7
  const random = (max: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % max
  let nextId = 0
  const create = (length: number): Toggle[] => Array.from({ length }, () => ({ id: nextId++, isOn: random(2) === 0 }))

  let alive = 0
  let rowRuns = 0
  const tick = signal(0)
  const items = signal<Toggle[]>([])
  const onAlive = (change: number) => (alive += change)
  const { host, text, unmount } = render(() => {
    const List = view(() => items.get(), (item) => item.id)
    return (
      <div>
        <h1>[</h1>
        <List>
          {(item) => {
            effect(() => void (tick.get(), rowRuns++))
            return <Row item={item} onAlive={onAlive} />
          }}
        </List>
        |
        <List>{(item) => <Row item={item} onAlive={onAlive} />}</List>
        <section>
          <List>{(item) => <Row item={item} onAlive={onAlive} />}</List>
        </section>
      </div>
    )
  })

  const changes: ((list: Toggle[]) => Toggle[])[] = [
    () => [],
    () => create(random(10)),
    (list) => [...list, ...create(random(6))],
    (list) => create(random(8)).reduce((all, item) => all.toSpliced(random(all.length + 1), 0, item), list),
    (list) => list.toSpliced(random(list.length + 1), 1 + random(3)),
    (list) => list.toReversed(),
    (list) => list.toSorted(() => random(3) - 1),
    (list) => list.map((item) => (random(2) ? { ...item, isOn: !item.isOn } : item)),
  ]

  let previous = new Map<number, Element>()
  for (let step = 0; step < 1500; step++) {
    const list = changes[random(changes.length)]!(items.get())
    items.set(list)
    flush()

    const shown = list.map((item) => `${item.id}${item.isOn ? '+' : '-'}`).join('')
    expect(text()).toBe(`[${shown}|${shown}${shown}`)
    expect(alive).toBe(list.length * 3)

    const current = new Map<number, Element>()
    const paragraphs = host.querySelectorAll('section > p')
    list.filter((item) => item.id % 3 === 0).forEach((item, i) => current.set(item.id, paragraphs[i]!))
    for (const [id, element] of current) if (previous.has(id)) expect(previous.get(id)).toBe(element)
    previous = current

    rowRuns = 0
    tick.set(step + 1)
    flush()
    expect(rowRuns).toBe(list.length)
  }
  unmount()
  expect([alive, host.innerHTML]).toEqual([0, ''])
})

test('rowsThatStay finds a longest increasing run', () => {
  const cases: [number[], number][] = [
    [[], 0],
    [[-1, -1], 0],
    [[0, 1, 2], 3],
    [[2, 1, 0], 1],
    [[0, 8, 2, 3, 1], 3],
    [[4, -1, 0, 5, 1, -1, 2], 3],
  ]
  for (const [oldIndexes, length] of cases) {
    const staying = rowsThatStay(Int32Array.from(oldIndexes))
    const values = staying.map((i) => oldIndexes[i]!)
    expect(staying.length).toBe(length)
    expect(values).toEqual(values.toSorted((a, b) => a - b))
    expect(values).not.toContain(-1)
  }
})

describe('rows with plain content between the tags', () => {
  test('need no markers when the content is one element that stays', () => {
    const items = signal(['a', 'b'])
    const { find } = render(() => {
      const Rows = view(() => items.get(), (item) => item)
      return <ul><Rows><li>x</li></Rows></ul>
    })
    expect(find('ul').childNodes.length).toBe(2)
  })

  test('move and disappear as a whole when the content can change', () => {
    const items = signal(['a', 'b', 'c'])
    const isWide = signal(false)
    const { find, text } = render(() => {
      const Rows = view(() => items.get(), (item) => item)
      return <ul><Rows>{(item) => (isWide.get() ? [item.get(), '1', '2 '] : <b>{item.get()} </b>)}</Rows>end</ul>
    })
    isWide.set(true)
    flush()
    items.set(['c', 'a', 'b'])
    flush()
    expect(text()).toBe('c12 a12 b12 end')
    items.set(['b'])
    flush()
    expect(text()).toBe('b12 end')
    items.set([])
    flush()
    expect(find('ul').textContent).toBe('end')
  })

  test('leave nothing behind when they fail halfway', () => {
    const errors = captureReportedErrors()
    const isShown = signal(false)
    const Broken = component(() => {
      throw new Error('broken')
    })
    const { find } = render(() => {
      const Rows = view(() => (isShown.get() ? [1] : []))
      return <ul><Rows><b>half</b><Broken /></Rows>end</ul>
    })
    const before = find('ul').childNodes.length
    isShown.set(true)
    flush()
    expect([errors, find('ul').textContent, find('ul').childNodes.length]).toEqual([['broken'], 'end', before])
  })
})

test('mixed insertions and removals preserve ordered middle rows across a later reorder', () => {
  const items = signal(letters('abcde'))
  const { find, text } = render(() => {
    const List = view(() => items.get(), (item) => item.id)
    return <ul><List>{(item) => <li>{item.get().name}</li>}</List></ul>
  })
  const b = find('li:nth-child(2)')
  const d = find('li:nth-child(4)')
  items.set(letters('xbdy'))
  flush()
  expect(text()).toBe('xbdy')
  expect(find('li:nth-child(2)')).toBe(b)
  expect(find('li:nth-child(3)')).toBe(d)
  items.set(letters('xdby'))
  flush()
  expect(text()).toBe('xdby')
  expect(find('li:nth-child(2)')).toBe(d)
  expect(find('li:nth-child(3)')).toBe(b)
})

test('middle edits update prefix values and shifted indexes without replacing retained nodes', () => {
  const items = signal(letters('ac'))
  const { find, text } = render(() => {
    const List = view(() => items.get(), item => item.id)
    return <ul><List>{(item, index) => <li>{index.get()}{item.get().name}</li>}</List></ul>
  })
  const a = find('li:first-child')
  const c = find('li:last-child')
  items.set([{ id: 97, name: 'A' }, ...letters('bc')])
  flush()
  expect(text()).toBe('0A1b2c')
  expect(find('li:last-child')).toBe(c)
  items.set(letters('ac'))
  flush()
  expect(text()).toBe('0a1c')
  expect(find('li:first-child')).toBe(a)
  expect(find('li:last-child')).toBe(c)
})
