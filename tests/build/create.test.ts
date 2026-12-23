import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { create, KINDS, nextSteps, packageManager, packageName, problemWith, type Kind } from '../../create/src/create.ts'

const templates = resolve(import.meta.dirname, '../../create/templates')
let root: string
beforeEach(() => (root = mkdtempSync(join(tmpdir(), 'create-dawnwing-'))))
afterEach(() => rmSync(root, { recursive: true }))

const start = (name: string, kind: Kind = 'app') => {
  const folder = join(root, name)
  create({ folder, kind, library: '1.2.3' }, templates)
  return { folder, project: JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) }
}

test.each(Object.keys(KINDS) as Kind[])('makes a project: %s', (kind) => {
  const { folder, project } = start('Café Tools', kind)
  expect(project.name).toBe('cafe-tools')
  expect(project.dependencies.dawnwing).toBe('1.2.3')
  expect(readFileSync(join(folder, '.gitignore'), 'utf8')).toContain('node_modules')
  expect(existsSync(join(folder, '_gitignore'))).toBe(false)
  expect(readdirSync(folder)).toEqual(expect.arrayContaining(['README.md', 'index.html', 'src', 'tsconfig.json', 'vite.config.ts']))
})

test('never writes over what is there', () => {
  const folder = join(root, 'mine')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), 'mine')
  expect(() => start('mine')).toThrow('is not empty')
  expect(readdirSync(folder)).toEqual(['package.json'])
  expect(readFileSync(join(folder, 'package.json'), 'utf8')).toBe('mine')
})

test('an empty folder is fine, also with a new repository in it', () => {
  mkdirSync(join(root, 'new', '.git'), { recursive: true })
  expect(start('new').project.name).toBe('new')
})

test('the name has to be one that npm takes', () => {
  expect(packageName('a/b/My first App!')).toBe('my-first-app')
  expect(packageName('../_x_')).toBe('x')
  expect(problemWith(join(root, '日本'))).toContain('at least one letter')
})

test('says what to type next, for the program that people use', () => {
  expect(packageManager('pnpm/10.1.0 npm/? node/v24')).toBe('pnpm')
  expect(packageManager('npm/11.0.0 node/v24')).toBe('npm')
  expect(packageManager('')).toBe('npm')
  expect(nextSteps('my app', 'bun')).toEqual(['cd "my app"', 'bun install', 'bun run dev'])
  expect(nextSteps('.', 'npm')).toEqual(['npm install', 'npm run dev'])
})
