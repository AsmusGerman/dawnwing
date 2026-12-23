import { expect, test } from 'vitest'
import { computed, createScope, flush, signal } from '../../src'
import { createTraceExplorer, traceEffect } from '../../src/debug'
import { createHost } from '../helpers'

test('inspect prior executions, traverse both directions and bound history', () => {
  const host = createHost()
  const price = signal(1)
  const tax = computed(() => price.get() * 2)
  const ui = createTraceExplorer(host, new Map<object, string>([[price, 'Price'], [tax, 'Tax']]))
  const stop = createScope(() => traceEffect(() => tax.get(), ui.report))
  const root = host.querySelector('section')!.shadowRoot!
  const list = root.querySelector('select')!
  const click = (name: string) => Array.from(root.querySelectorAll('button')).find(b => b.textContent === name)!.click()
  click('← Tax')
  click('← Price')
  expect(root.querySelector('h3')!.textContent).toContain('Price')
  click('Tax →')
  price.set(2)
  flush()
  expect(list.options.length).toBe(3)
  list.selectedIndex = 0
  list.dispatchEvent(new Event('change'))
  price.set(3)
  flush()
  expect(list.selectedIndex).toBe(0)
  click('Follow latest')
  expect(list.selectedIndex).toBe(4)
  for (let i = 0; i < 105; i++) ui.report({ type: 'invalidate' })
  expect(list.options.length).toBe(100)
  stop()
  expect(root.querySelector('h3')!.textContent).toContain('disposed')
  click('Clear')
  expect(list.options.length).toBe(0)
  ui.dispose()
  ui.report({ type: 'invalidate' })
  expect(host.childNodes.length).toBe(0)
  expect(list.options.length).toBe(0)
})
