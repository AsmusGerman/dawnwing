#!/usr/bin/env node
import { dependencies } from './dependencies.ts'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { applyFixes, examine, type Problem } from './examine.ts'
import { describe, stylesFor, summarize } from './report.ts'

const HELP = `Usage: dawnwing doctor [files or folders] [options]

Finds mistakes in code that uses Dawnwing. Looks in the current folder if you name none.

  --deps   List potential direct reads in computed and effect callbacks
  --fix    Repair what has one right answer
  --json   Print the problems as JSON, for other tools
  --help   Show this

It ends with code 1 if there are problems, so that CI can stop.
Each check is explained in docs/doctor.md.`

const SKIPPED_FOLDERS = new Set(['node_modules', 'dist', 'build', 'coverage'])

function filesIn(path: string): string[] {
  if (statSync(path).isFile()) return [path]
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const inner = join(path, entry.name)
    if (entry.isDirectory()) return SKIPPED_FOLDERS.has(entry.name) || entry.name.startsWith('.') ? [] : filesIn(inner)
    return /\.[jt]sx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [inner] : []
  })
}

/** Returns the exit code. */
function main(args: string[]): number {
  const { values: options, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { deps: { type: 'boolean' }, fix: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean' } },
  })
  const [command, ...paths] = positionals
  if (options.help || command !== 'doctor') {
    console.log(HELP)
    return options.help ? 0 : 2
  }

  const files = (paths.length > 0 ? paths : ['.']).flatMap(filesIn)
  const reads: ReturnType<typeof dependencies> = []
  const problems: Problem[] = []
  const styles = stylesFor(Boolean(process.stdout.isTTY) && !process.env.NO_COLOR)
  let fixed = 0

  for (const file of files) {
    let code = readFileSync(file, 'utf8')
    const path = relative('.', file)
    let found = examine(path, code)
    if (options.fix) {
      const result = applyFixes(code, found)
      if (result.fixed > 0) {
        writeFileSync(file, result.code)
        fixed += result.fixed
        code = result.code
        found = examine(path, code)
      }
    }
    if (options.deps) reads.push(...dependencies(path, code))
    problems.push(...found)
    if (!options.json) for (const problem of found) console.log(`${describe(problem, code, styles)}\n`)
  }

  if (options.json) {
    const list = problems.map(({ fix, ...problem }) => ({ ...problem, canFix: fix !== undefined }))
    console.log(JSON.stringify({ files: files.length, fixed, problems: list, ...(options.deps && { dependencies: reads }) }, null, 2))
  } else {
    for (const { path, line, kind, owner, sources } of reads) {
      console.log(`${path}:${line} ${kind} ${owner} <- ${sources.join(', ')}`)
    }
    if (fixed > 0) console.log(`Repaired ${fixed}.`)
    console.log(summarize(problems, files.length))
  }
  return problems.length > 0 ? 1 : 0
}

try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 2
}
