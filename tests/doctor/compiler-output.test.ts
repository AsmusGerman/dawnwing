import { transformSync } from '@babel/core'
import { expect, test } from 'vitest'
import { liveContent } from '../../src/compiler/live-content'

function transform(expression: string) {
  return transformSync('<List>{() => ' + expression + '}</List>', {
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['jsx', 'typescript'] },
    plugins: [liveContent],
  })!.code!
}

test('type wrappers alone do not introduce a live fragment', () => {
  expect(transform('("label" as const) satisfies string')).not.toContain('<>')
  expect(transform('value!')).not.toContain('<>')
  expect(transform('value.get()! as string')).toContain('<>')
})

test('static templates emit a shorter literal while dynamic coercion stays live', () => {
  const expression = '`id-${42}-${true}-${null}`'
  const output = transform(expression)
  expect(output).toContain('"id-42-true-null"')
  expect(output.length).toBeLessThan(transform('`id-${value.get()}-${true}-${null}`').length)
  expect(transform('`x${"a"}\\n${2}`')).toContain('xa\\n2')
  expect(transform('`id-${value.get()}`')).toContain('<>')
  expect(transform('`id-${object}`')).toContain('<>')
})
