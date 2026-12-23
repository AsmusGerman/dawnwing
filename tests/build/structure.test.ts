import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

/** The examples, the starter and the site show how to lay out a project, so they have to follow docs/structure.md themselves. */
const examples = resolve(import.meta.dirname, '../../examples')

const projects = [...readdirSync(examples).map((name) => join(examples, name)), ...['create/templates/app', 'site'].map((path) => resolve(examples, '..', path))]

describe.each(projects)('%s', (project) => {
  const root = join(project, 'src')
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.(tsx?|css)$/.test(file))
  const importsOf = new Map(files.filter((file) => !file.endsWith('.css')).map((file) => [file, readImports(root, file, files)]))
  const importsFrom = (pattern: RegExp) =>
    [...importsOf].flatMap(([file, imports]) => (pattern.test(file) ? imports.map((to) => ({ file, to })) : []))

  test('models know nothing about signals, tags, requests or other roles', () => {
    expect(importsFrom(/\.model\.ts$/).filter(({ to }) => to.startsWith('dawnwing') || /\.(tsx|store\.ts|api\.ts)$/.test(to))).toEqual([])
  })

  test('requests do not know who asks', () => {
    expect(importsFrom(/\.api\.ts$/).filter(({ to }) => /\.(tsx|store\.ts)$/.test(to))).toEqual([])
  })

  test('stores do not know who shows them', () => {
    expect(importsFrom(/\.store\.ts$/).filter(({ to }) => to.endsWith('.tsx'))).toEqual([])
  })

  test('what is shared does not depend on a feature', () => {
    const isLocal = (to: string) => files.includes(to)
    expect(importsFrom(/^shared\//).filter(({ to }) => isLocal(to) && !to.startsWith('shared/'))).toEqual([])
  })

  test('no file needs itself, directly or through others', () => {
    const visit = (file: string, path: string[]): string[] | undefined => {
      if (path.includes(file)) return [...path, file]
      for (const to of importsOf.get(file) ?? []) {
        const circle = visit(to, [...path, file])
        if (circle) return circle
      }
      return undefined
    }
    expect([...importsOf.keys()].map((file) => visit(file, [])).find(Boolean)).toBeUndefined()
  })

  test('every style file is next to the component that uses it', () => {
    // Except for what the whole page needs, which main.tsx imports.
    const ofComponents = files.filter((file) => file.endsWith('.css') && !importsOf.get('main.tsx')!.includes(file))
    for (const css of ofComponents) {
      expect(importsOf.get(css.replace('.css', '.tsx')), css).toContain(css)
    }
  })
})

/** Files of the example by their path in `src`, and packages by their name. */
function readImports(root: string, file: string, files: string[]): string[] {
  const code = readFileSync(join(root, file), 'utf8')
  return [...code.matchAll(/(?:from |import |import\()'([^']+)'/g)].map(([, source]) => {
    if (!source!.startsWith('.')) return source!
    const path = relative(root, resolve(root, dirname(file), source!.replace('?scoped', ''))).replaceAll('\\', '/')
    return [path, `${path}.ts`, `${path}.tsx`].find((it) => files.includes(it)) ?? path
  })
}
