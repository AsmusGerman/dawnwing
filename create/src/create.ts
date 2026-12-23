import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

export const KINDS = {
  app: 'An app: a page that loads data, laid out for more',
  widget: 'A widget: an HTML element for a page that you already have',
} as const

export type Kind = keyof typeof KINDS

export interface Options {
  /** Where the project goes. The last part is also its name. */
  folder: string
  kind: Kind
  /** What to install as `dawnwing`: a version, or a file while you work on the library itself. */
  library: string
}

/** A problem that the person can solve. */
export class Problem extends Error {}

/** Copies a template. Never writes over anything that is there. */
export function create({ folder, kind, library }: Options, templates: string): void {
  const problem = problemWith(folder)
  if (problem) throw new Problem(problem)

  mkdirSync(folder, { recursive: true })
  cpSync(join(templates, kind), folder, { recursive: true })
  // npm leaves out a file with its real name when it packs us.
  renameSync(join(folder, '_gitignore'), join(folder, '.gitignore'))

  const file = join(folder, 'package.json')
  const project = JSON.parse(readFileSync(file, 'utf8'))
  project.name = packageName(folder)
  project.dependencies.dawnwing = library
  writeFileSync(file, `${JSON.stringify(project, null, 2)}\n`)
}

/** Why a project cannot go there, or nothing if it can. */
export function problemWith(folder: string): string | undefined {
  if (packageName(folder) === '') return 'The name needs at least one letter from a to z, or a digit.'
  if (!existsSync(folder)) return undefined
  // Someone may have made an empty repository first.
  const others = readdirSync(folder).filter((name) => name !== '.git')
  return others.length > 0 ? `The folder "${folder}" is not empty. Choose another name.` : undefined
}

/** npm only takes small letters, digits and dashes: `My first App` is `my-first-app`. */
export function packageName(folder: string): string {
  return basename(resolve(folder))
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The program that someone started us with, to tell them what to type next. */
export function packageManager(agent = process.env.npm_config_user_agent ?? ''): string {
  return /^(pnpm|yarn|bun)\//.exec(agent)?.[1] ?? 'npm'
}

/** What to type after `create` is done. */
export function nextSteps(folder: string, manager: string): string[] {
  const enter = resolve(folder) === process.cwd() ? [] : [`cd ${/\s/.test(folder) ? `"${folder}"` : folder}`]
  return [...enter, `${manager} install`, `${manager} run dev`]
}
