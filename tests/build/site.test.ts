import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { shownLines, type Answer } from '../../site/src/demo/demo.model'
import { byFolder, examples, findLine } from '../../site/src/examples/examples.model'

const root = resolve(import.meta.dirname, '../..')
const linesOf = (path: string) => readFileSync(join(root, path), 'utf8').split('\n')

test('the site has all examples', () => {
  expect(examples.map(({ name }) => name).toSorted()).toEqual(readdirSync(join(root, 'examples')).toSorted())
})

describe('the notes point at code that is there', () => {
  const notes = examples.flatMap(({ name, notes }) => notes.map((note) => ({ name, ...note })))
  test.each(notes)('$name: $title', ({ name, file, line }) => {
    const lines = linesOf(`examples/${name}/src/${file}`)
    expect(lines.filter((it) => it.includes(line)), 'exactly one line').toHaveLength(1)
  })
})

test('finds a line in colored code', () => {
  const lines = ['<i style="color:red">import</i> x', '<i>&lt;</i><i>order.sending</i><i>&gt;</i>']
  expect(findLine({ path: 'a.tsx', lines }, '<order.sending>')).toBe(1)
})

test('files are grouped by their folder, and the loose ones come first', () => {
  const files = ['cart/cart.store.ts', 'App.tsx', 'cart/Cart.tsx'].map((path) => ({ path, lines: [] }))
  expect(byFolder(files).map(({ folder, files }) => [folder, files.length])).toEqual([
    ['', 1],
    ['cart', 2],
  ])
})

test('the demo lights up what is on the page', () => {
  const lines = linesOf('site/src/demo/Crew.tsx')
  const shown = (answer: Answer) => [...shownLines(lines, answer)].map((index) => lines[index]!.trim()).join('\n')
  expect(shown('loading')).toContain('Calling the tower')
  expect(shown('loading')).not.toContain('crew.data')
  // One state in two places, which is the point.
  expect(shown('ready').match(/<crew\.data>/g)).toHaveLength(2)
  expect(shown('ready')).not.toContain('Nobody is on board')
  expect(shown('empty')).toContain('Nobody is on board')
  expect(shown('empty')).not.toContain('person.get()')
  expect(shown('failed')).toContain('error.get().message')
})
