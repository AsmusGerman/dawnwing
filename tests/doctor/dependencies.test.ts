import { expect, test } from 'vitest'
import { dependencies } from '../../src/doctor/dependencies'

test('reports direct potential reads in source order without nested callbacks or shadowed imports', () => {
  const code = [
    "import { computed as derive, effect } from 'dawnwing'",
    "const cost = derive(() => active.get() ? cart.total.get() + cart.total.get() : fallback.get())",
    "effect(() => { cost.get(); queueMicrotask(() => later.get()); map.get(1) })",
    "function other(derive) { return derive(() => ignored.get()) }",
  ].join('\n')
  expect(dependencies('cart.js', code)).toEqual([
    { path: 'cart.js', line: 2, kind: 'computed', owner: 'cost', sources: ['active', 'cart.total', 'fallback'] },
    { path: 'cart.js', line: 3, kind: 'effect', owner: '(anonymous)', sources: ['cost'] },
  ])
})
