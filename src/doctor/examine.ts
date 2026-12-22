import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { Edit, Tools } from './check.ts'
import { checks } from './checks/index.ts'
import { parse, type Source } from './source.ts'

export interface Problem {
  check: string
  path: string
  /** Counted from 1, as editors do. */
  line: number
  column: number
  message: string
  help: string
  fix?: Edit
}

export interface ExamineOptions {
  /** Returns the code of a file, or undefined if there is none. */
  read?: (path: string) => string | undefined
}

const readFromDisk = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined)

/** Finds the problems in one file. A file that does not use the library has none. */
export function examine(path: string, code: string, { read = readFromDisk }: ExamineOptions = {}): Problem[] {
  if (!/['"]dawnwing(\/|['"])/.test(code)) return []

  let source: Source
  try {
    source = parse(path, code)
  } catch (error) {
    const { loc, message } = error as { loc?: { line: number; column: number }; message: string }
    const problem = { check: 'unreadable', path, line: loc?.line ?? 1, column: (loc?.column ?? 0) + 1 }
    // Babel puts the path in front and the position at the end. We show both ourselves.
    const reason = message.split('\n')[0]!.replace(`${resolve(path)}: `, '').replace(/ \(\d+:\d+\)$/, '')
    return [{ ...problem, message: reason, help: 'Fix the syntax first. The other checks need it.' }]
  }

  const tools: Tools = { open: (from, specifier) => openImport(from, specifier, read) }
  const ignored = ignoredLines(code)
  const problems: Problem[] = []
  for (const check of checks) {
    for (const { node, message, help, fix } of check.run(source, tools)) {
      const { line, column } = node.loc!.start
      if (ignored.get(line)?.has(check.name)) continue
      problems.push({ check: check.name, path, line, column: column + 1, message, help, ...(fix && { fix }) })
    }
  }
  return problems.sort((a, b) => a.line - b.line || a.column - b.column)
}

function openImport(from: string, specifier: string, read: (path: string) => string | undefined): Source | undefined {
  if (!specifier.startsWith('.')) return undefined
  const base = join(dirname(from), specifier)
  for (const path of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (!/\.[jt]sx?$/.test(path)) continue
    const code = read(path)
    if (code === undefined) continue
    try {
      return parse(path, code)
    } catch {
      // It is reported when that file is examined itself.
      return undefined
    }
  }
  return undefined
}

/** `// doctor-ignore frozen-choice: the role never changes`, on the line itself or the one before. */
function ignoredLines(code: string): Map<number, Set<string>> {
  const ignored = new Map<number, Set<string>>()
  for (const [index, text] of code.split('\n').entries()) {
    const names = /\/[/*]\s*doctor-ignore\s+([\w-]+(?:\s*,\s*[\w-]+)*)/.exec(text)?.[1]
    if (names === undefined) continue
    for (const line of [index + 1, index + 2]) {
      const known = ignored.get(line) ?? new Set()
      for (const name of names.split(',')) known.add(name.trim())
      ignored.set(line, known)
    }
  }
  return ignored
}

/** Applies every fix that does not touch another one. */
export function applyFixes(code: string, problems: Problem[]): { code: string; fixed: number } {
  const edits = problems.flatMap(({ fix }) => (fix ? [fix] : [])).sort((a, b) => a.start - b.start)
  let result = ''
  let position = 0
  let fixed = 0
  for (const { start, end, text } of edits) {
    if (start < position) continue
    result += code.slice(position, start) + text
    position = end
    fixed++
  }
  return { code: result + code.slice(position), fixed }
}
