#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { create, KINDS, nextSteps, packageManager, Problem, problemWith, type Kind } from './create.ts'

const HELP = `Usage: npm create dawnwing@alpha [folder] -- [options]

Starts a new project with Dawnwing. Asks for what you leave out.

  --app             ${KINDS.app}
  --widget          ${KINDS.widget}
  --library <what>  Use this version of dawnwing, or a file such as ../dawnwing.tgz
  --help            Show this`

const inPackage = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url))

async function main(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { app: { type: 'boolean' }, widget: { type: 'boolean' }, library: { type: 'string' }, help: { type: 'boolean' } },
  })
  if (values.help) return console.log(HELP)
  if (values.app && values.widget) throw new Problem('Choose --app or --widget, not both.')
  if (positionals.length > 1) throw new Problem('Give one folder. If its name has spaces, put it in quotes.')

  let folder = positionals[0]
  let kind: Kind | undefined = values.app ? 'app' : values.widget ? 'widget' : undefined
  if (folder !== undefined) {
    const problem = problemWith(folder)
    if (problem) throw new Problem(problem)
  }
  if (folder === undefined || kind === undefined) {
    // Nobody is there to answer in a script.
    if (!process.stdin.isTTY) {
      if (folder === undefined) throw new Problem('Say where the project goes: npm create dawnwing@alpha my-app')
      kind ??= 'app'
    } else {
      ;({ folder, kind } = await ask(folder, kind))
    }
  }

  // Both packages always have the same version. Until 1.0 any version can change the API, so it is exact.
  const { version } = JSON.parse(readFileSync(inPackage('package.json'), 'utf8'))
  create({ folder, kind, library: values.library ?? version }, inPackage('templates'))
  console.log(`\nYour project is in "${folder}". Next:\n`)
  for (const step of nextSteps(folder, packageManager())) console.log(`  ${step}`)
  console.log('\nThe README there says what is what.')
}

async function ask(folder: string | undefined, kind: Kind | undefined): Promise<{ folder: string; kind: Kind }> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    while (folder === undefined) {
      const answer = (await terminal.question('Name of the project (my-app): ')).trim() || 'my-app'
      const problem = problemWith(answer)
      if (problem) console.log(problem)
      else folder = answer
    }
    const kinds = Object.keys(KINDS) as Kind[]
    if (kind === undefined) {
      console.log('\nWhat do you want to make?')
      kinds.forEach((it, index) => console.log(`  ${index + 1}. ${KINDS[it]}`))
    }
    while (kind === undefined) {
      const answer = (await terminal.question('1 or 2 (1): ')).trim() || '1'
      kind = kinds[Number(answer) - 1] ?? kinds.find((it) => it === answer.toLowerCase())
    }
    return { folder, kind }
  } finally {
    terminal.close()
  }
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  // Someone who pressed Ctrl+C knows what happened.
  if (error instanceof Error && error.name === 'AbortError') process.exit(130)
  const { code, message } = error as Error & { code?: string }
  // Node adds a long explanation about dashes after the first sentence.
  if (code?.startsWith('ERR_PARSE_ARGS')) console.error(`${message.split('. ')[0]}. See --help.`)
  else console.error(error instanceof Problem ? message : error)
  process.exitCode = 1
}
