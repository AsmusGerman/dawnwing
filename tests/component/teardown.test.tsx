import { expect, test } from 'vitest'
import { component, effect, flush, mount, onCleanup, signal } from '../../src'
import { createHost } from '../helpers'

test('whole host teardown disposes effects before clearing DOM and is idempotent', () => {
  const host = createHost()
  const count = signal(0)
  const log: string[] = []
  const stop = mount(component(() => {
    effect(() => log.push(String(count.get())))
    onCleanup(() => log.push(host.textContent!))
    return [<i>first</i>, <b>last</b>]
  }), host)
  count.set(1)
  stop()
  stop()
  flush()
  expect(log).toEqual(['0', 'firstlast'])
  expect(host.childNodes).toHaveLength(0)
})

test('teardown keeps siblings inserted during cleanup and independent roots', () => {
  const host = createHost()
  const a = mount(() => <i>A</i>, host)
  const b = mount(component(() => {
    onCleanup(() => host.append('tail'))
    return <i>B</i>
  }), host)
  a()
  expect(host.textContent).toBe('B')
  b()
  expect(host.textContent).toBe('tail')
})
