import { transformSync } from '@babel/core'
import jsxCompiler from 'babel-plugin-jsx-dom-expressions'
import { expect, test } from 'vitest'
import { liveContent } from '../../src/compiler/live-content'

function compile(source: string, dom = false) {
  return transformSync(source, {
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['jsx'] },
    plugins: dom ? [liveContent, [jsxCompiler, { moduleName: 'dawnwing/runtime', generate: 'dom' }]] : [liveContent],
  })!.code!
}

test('constant attributes generate the same DOM code as handwritten literal attributes', () => {
  const jsx = '<div data-id={`item-${42}`} title={`row ${true}`} />'
  const literal = '<div data-id="item-42" title="row true" />'
  expect(compile(jsx)).toBe(compile(literal))
  expect(compile(jsx, true)).toBe(compile(literal, true))
})

test('retain expressions when reads, escaping or prop semantics matter', () => {
  for (const jsx of [
    '<div title={`row ${item.get()}`} />',
    '<div title={`a&amp;b`} />',
    '<div {...props} title={`x`} />',
    '<Panel title={`x`} />',
    '<x-panel title={`x`} />',
    '<input value={`x`} />',
  ]) expect(compile(jsx)).toContain('`')
})
