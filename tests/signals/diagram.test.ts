import { expect, test } from 'vitest'
import { computed, createScope, flush, signal } from '../../src'
import { dependencyDiagram, traceEffect } from '../../src/debug'

test('diagrams share upstream nodes, follow new branches and never read signal values', () => {
  const source = signal(2)
  const enabled = signal(true)
  let calls = 0
  const a = computed(() => { calls++; return source.get() * 2 })
  const b = computed(() => source.get() + 1)
  const names = new Map<object, string>([[source, 'price'], [a, 'double'], [b, 'plus"<>']])
  let diagram = ''
  const stop = createScope(() => traceEffect(() => {
    a.get()
    if (enabled.get()) b.get()
  }, event => {
    if (event.type === 'run') diagram = dependencyDiagram(event, names)
  }))
  expect(diagram.match(/"price"/g)).toHaveLength(1)
  expect(diagram).toContain('plus___')
  expect(diagram.match(/-->/g)).toHaveLength(5)
  enabled.set(false)
  flush()
  expect(diagram).not.toContain('plus')
  expect(diagram.match(/-->/g)).toHaveLength(3)
  expect(calls).toBe(1)
  stop()
})
