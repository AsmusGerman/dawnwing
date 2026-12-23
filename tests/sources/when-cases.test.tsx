import { expect, expectTypeOf, test, vi } from 'vitest'
import { flush, signal, when, type ReadonlySignal } from '../../src'
import { render } from '../helpers'

enum Phase { Idle, Saving, Done }

test('numeric enum zero is a case, reverse mappings stay hidden and inactive content is lazy', () => {
  const phase = signal<Phase>(Phase.Idle)
  const read = vi.fn(() => phase.get())
  const { text } = render(() => {
    const screen = when(read, Phase)
    expect(Object.keys(screen)).toEqual(['Idle', 'Saving', 'Done'])
    return [<screen.Idle>ready</screen.Idle>, <screen.Saving>saving</screen.Saving>, <screen.Done>done</screen.Done>]
  })
  expect(text()).toBe('ready')
  phase.set(Phase.Saving)
  flush()
  expect(text()).toBe('saving')
  phase.set(Phase.Done)
  flush()
  expect(text()).toBe('done')
  expect(read).toHaveBeenCalledTimes(3)
})

test('literal maps expose named tags and allow partial switches', () => {
  const status = signal<'idle' | 'in-progress' | 'done'>('idle')
  const { text } = render(() => {
    const tab = when(() => status.get(), { Ready: 'idle', Busy: 'in-progress' })
    // @ts-expect-error unknown case value
    when(() => status.get(), { Failed: 'error' })
    // @ts-expect-error undeclared branch
    void tab.Unknown
    return [<tab.Ready>ready</tab.Ready>, <tab.Busy>busy</tab.Busy>]
  })
  expect(text()).toBe('ready')
  status.set('in-progress')
  flush()
  expect(text()).toBe('busy')
  status.set('done')
  flush()
  expect(text()).toBe('')
})

test('string enum members and numeric-looking cases keep their names', () => {
  enum Color { Red = 'red', Blue = 'blue' }
  const { text } = render(() => {
    const color = when(() => Color.Red as Color, Color)
    const { '0': Zero } = when(() => '0' as const, ['0'])
    return [<color.Red>red</color.Red>, <Zero>zero</Zero>]
  })
  expect(text()).toBe('redzero')
})

test('a list of values has a view for each, and one for the others', () => {
  type Tab = 'info' | 'reviews' | 'price' | 'other'
  const tab = signal<Tab>('info')
  const { text, find } = render(() => {
    const current = when(() => tab.get(), ['info', 'reviews'])
    // @ts-expect-error not a tab
    when(() => tab.get(), ['size'])
    // @ts-expect-error not in the list
    void current.price
    // @ts-expect-error the name is taken
    when(() => 'otherwise' as 'otherwise' | 'a', ['otherwise'])
    return (
      <div>
        <current.info>Info</current.info>
        <current.reviews>Reviews</current.reviews>
        <current.otherwise>
          {(name) => {
            expectTypeOf(name).toEqualTypeOf<ReadonlySignal<'price' | 'other'>>()
            return <b>no {name.get()}</b>
          }}
        </current.otherwise>
      </div>
    )
  })
  expect(text()).toBe('Info')
  tab.set('reviews')
  flush()
  expect(text()).toBe('Reviews')
  tab.set('price')
  flush()
  const element = find('b')
  tab.set('other')
  flush()
  expect([text(), find('b')]).toEqual(['no other', element])
})
