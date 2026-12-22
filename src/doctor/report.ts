import type { Problem } from './examine.ts'

type Style = (text: string) => string

const ansi =
  (code: number): Style =>
  (text) =>
    `\u001b[${code}m${text}\u001b[0m`

export interface Styles {
  bold: Style
  dim: Style
  accent: Style
}

const plain: Styles = { bold: (text) => text, dim: (text) => text, accent: (text) => text }
const colored: Styles = { bold: ansi(1), dim: ansi(2), accent: ansi(33) }

export const stylesFor = (hasColors: boolean): Styles => (hasColors ? colored : plain)

/**
 * ```text
 * src/Orders.tsx:12:18  forgotten-state
 *   "orders" can fail, but its error is not shown anywhere.
 *
 *   12 │ const orders = resource(() => id.get(), fetchOrders)
 *      │                ^
 *   Place <orders.error> where people should see that loading failed.
 * ```
 */
export function describe(problem: Problem, code: string, { bold, dim, accent }: Styles = plain): string {
  const { check, path, line, column, message, help } = problem
  const number = String(line)
  const text = (code.split('\n')[line - 1] ?? '').replaceAll('\t', ' ')
  const indent = text.length - text.trimStart().length
  const margin = ' '.repeat(number.length)

  return [
    `${bold(`${path}:${line}:${column}`)}  ${accent(check)}`,
    `  ${message}`,
    '',
    `  ${dim(`${number} │`)} ${text.trim()}`,
    `  ${dim(`${margin} │`)} ${' '.repeat(Math.max(0, column - 1 - indent))}${accent('^')}`,
    `  ${help}`,
  ].join('\n')
}

export function summarize(problems: Problem[], files: number): string {
  const inFiles = `${files} ${files === 1 ? 'file' : 'files'}`
  if (problems.length === 0) return `Healthy: no problems in ${inFiles}.`
  const count = `${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`
  const fixable = problems.filter(({ fix }) => fix).length
  return `${count} in ${inFiles}.${fixable > 0 ? ` Run it again with --fix to repair ${fixable}.` : ''}`
}
