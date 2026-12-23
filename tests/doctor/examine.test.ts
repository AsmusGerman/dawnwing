import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, onTestFinished, test } from 'vitest'
import { applyFixes, examine } from '../../src/doctor/examine'
import { describe as report } from '../../src/doctor/report'

const problemsIn = (code: string) => examine('src/a.tsx', code)

test('says where, what and how to fix it', () => {
  const code = `import { signal } from 'dawnwing'\nconst tasks = signal([])\nfunction add(task) {\n    tasks.get().push(task)\n}`
  const [problem] = problemsIn(code)
  expect(report(problem!, code)).toBe(
    [
      'src/a.tsx:4:5  changed-in-place',
      '  push() changes the array inside "tasks", but nothing updates: it is still the same array.',
      '',
      '  4 │ tasks.get().push(task)',
      '    │ ^',
      '  Set a new array: tasks.set([...tasks.get(), …]).',
    ].join('\n'),
  )
})

test('can be told to leave something alone', () => {
  const code = (comment: string) => `import { signal } from 'dawnwing'\nconst a = signal([])\n${comment}\na.get().push(1)`
  expect(problemsIn(code('// doctor-ignore changed-in-place: nobody shows this'))).toEqual([])
  expect(problemsIn(code('/* doctor-ignore other, changed-in-place */'))).toEqual([])
  expect(problemsIn(code('// doctor-ignore frozen-choice')).length).toBe(1)
})

test('repairs what has one right answer, and the result is healthy', () => {
  const code = `import { component, signal } from 'dawnwing'
const tasks = signal([])
tasks.get().push(1, 2)
tasks.get().unshift(0)
tasks.get().sort((a, b) => a - b)
const last = tasks.get().reverse()[0]
const App = component(() => {
  return tasks.get().length > 0 ? <p>some</p> : <p>none</p>
})`
  const { code: repaired, fixed } = applyFixes(code, problemsIn(code))
  expect(fixed).toBe(5)
  expect(repaired).toBe(`import { component, signal } from 'dawnwing'
const tasks = signal([])
tasks.set([...tasks.get(), 1, 2])
tasks.set([0, ...tasks.get()])
tasks.set(tasks.get().toSorted((a, b) => a - b))
const last = tasks.get().toReversed()[0]
const App = component(() => {
  return <>{tasks.get().length > 0 ? <p>some</p> : <p>none</p>}</>
})`)
  expect(problemsIn(repaired)).toEqual([])
})

test('does not repair when it is not sure', () => {
  const code = `import { signal } from 'dawnwing'\nconst a = signal([])\nconst length = a.get().push(1)\nconst removed = a.get().splice(0, 1)\na.get().pop()`
  const problems = problemsIn(code)
  expect(problems.length).toBe(3)
  expect(applyFixes(code, problems)).toEqual({ code, fixed: 0 })
})

test('reports a file that it cannot read, and goes on', () => {
  const [problem] = problemsIn(`import { signal } from 'dawnwing'\nconst = 1`)
  expect(problem).toMatchObject({ check: 'unreadable', line: 2, message: 'Unexpected token' })
})

test('reads plain TypeScript and JavaScript', () => {
  const code = `import { signal } from 'dawnwing'\nconst a = signal<number[]>([])\nconst b = <T>(x: T) => x\na.get().push(1)`
  expect(examine('a.ts', code).length).toBe(1)
  expect(examine('a.jsx', `import { signal } from 'dawnwing'\nconst a = <p />\n`)).toEqual([])
})

test('our own example is healthy', () => {
  const folder = 'examples/shop/src'
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file))
  expect(files.length).toBeGreaterThan(10)
  for (const file of files) {
    const path = join(folder, file)
    expect(examine(path, readFileSync(path, 'utf8'))).toEqual([])
  }
})

test('the command finds, repairs and tells CI', () => {
  const folder = mkdtempSync(join(tmpdir(), 'doctor-'))
  onTestFinished(() => rmSync(folder, { recursive: true }))
  const file = join(folder, 'a.tsx')
  writeFileSync(file, `import { signal } from 'dawnwing'\nconst a = signal([])\na.get().push(1)\n`)
  writeFileSync(join(folder, 'other.ts'), 'export const x = 1\n')

  const run = (...args: string[]) => {
    try {
      const output = execFileSync('bun', ['src/doctor/cli.ts', 'doctor', folder, ...args], { encoding: 'utf8' })
      return { code: 0, output }
    } catch (error) {
      const { status, stdout } = error as { status: number; stdout: string }
      return { code: status, output: stdout }
    }
  }

  const first = run()
  expect(first.code).toBe(1)
  expect(first.output).toContain('1 problem in 2 files. Run it again with --fix to repair 1.')
  const json = JSON.parse(run('--json').output)
  expect(json).toMatchObject({ files: 2, problems: [{ check: 'changed-in-place', line: 3, canFix: true }] })

  expect(json).not.toHaveProperty('dependencies')
  writeFileSync(join(folder, 'other.ts'), "import { computed } from 'dawnwing'\nconst tax = computed(() => price.get() * rate.get())")
  const report = run('--deps', '--json')
  expect(report.code).toBe(1)
  expect(JSON.parse(report.output).dependencies).toMatchObject([
    { kind: 'computed', line: 2, owner: 'tax', sources: ['price', 'rate'] },
  ])
  expect(run('--deps').output).toContain('other.ts:2 computed tax <- price, rate')

  const repaired = run('--fix')
  expect(repaired).toMatchObject({ code: 0 })
  expect(repaired.output).toContain('Repaired 1.\nHealthy: no problems in 2 files.')
  expect(readFileSync(file, 'utf8')).toContain('a.set([...a.get(), 1])')
})
