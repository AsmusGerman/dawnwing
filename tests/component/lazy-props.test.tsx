import { expect, test } from 'vitest'
import { component, flush, mount, onMount, signal, type Props } from '../../src'
import { createHost } from '../helpers'

test('first read after setup is cached per instance, including absent props', () => {
  const values: Props<{ title?: string }>[] = []
  const Child = component<{ title?: string }>(props => {
    values.push(props)
    return null
  })
  const title = signal('A')
  const host = createHost()
  const stop = mount(() => [<Child title={title} />, <Child />], host)
  const first = values[0]!.title
  const second = values[1]!.title
  expect(first).toBe(values[0]!.title)
  expect(first).not.toBe(second)
  expect(second.get()).toBeUndefined()
  title.set('B')
  expect(first.get()).toBe('B')
  stop()
})

test('props first accessed in onMount are ready and referentially stable', () => {
  const log: string[] = []
  const Child = component<{ title: string }>(props => {
    onMount(() => log.push(props.title.get()))
    return null
  })
  const stop = mount(() => <Child title="ready" />, createHost())
  flush()
  stop()
  expect(log).toEqual(['ready'])
})
