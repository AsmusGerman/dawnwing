import { CellError } from './values'
import { columnName, parseReference, type Area, type Reference } from './references'

export type Token = { start: number; end: number } & (
  | { type: 'number'; value: number }
  | { type: 'text'; value: string }
  | { type: 'reference'; reference: Reference }
  | { type: 'name'; value: string }
  | { type: 'symbol'; value: string }
)

const PATTERN =
  /\s*(?:(?<number>\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|"(?<text>(?:[^"]|"")*)"|(?:(?:'(?<quoted>[^']+)'|(?<sheet>[A-Za-z_]\w*))!)?(?<cell>\$?[A-Za-z]{1,2}\$?[1-9]\d{0,3})(?![\w(])|(?<name>[A-Za-z_][\w.]*)|(?<symbol><=|>=|<>|[-+*\/^&=<>%(),:;]))/y

/** Splits a formula, without its `=`. */
export function tokenize(formula: string): Token[] {
  const tokens: Token[] = []
  const end = formula.trimEnd().length
  PATTERN.lastIndex = 0
  while (PATTERN.lastIndex < end) {
    const position = PATTERN.lastIndex
    const match = PATTERN.exec(formula)
    if (!match) throw new CellError('#ERROR!', `I do not understand "${formula.slice(position).trim()}".`)
    const { number, text, quoted, sheet, cell, name, symbol } = match.groups!
    const at = { start: position + match[0].length - match[0].trimStart().length, end: PATTERN.lastIndex }
    if (number !== undefined) tokens.push({ ...at, type: 'number', value: Number(number) })
    else if (text !== undefined) tokens.push({ ...at, type: 'text', value: text.replaceAll('""', '"') })
    else if (cell !== undefined) {
      const owner = quoted ?? sheet
      tokens.push({ ...at, type: 'reference', reference: { ...parseReference(cell)!, ...(owner && { sheet: owner }) } })
    } else if (name !== undefined) tokens.push({ ...at, type: 'name', value: name.toUpperCase() })
    else tokens.push({ ...at, type: 'symbol', value: symbol! })
  }
  return tokens
}

export function writeReference({ sheet, column, row, isColumnFixed, isRowFixed }: Reference): string {
  const cell = `${isColumnFixed ? '$' : ''}${columnName(column)}${isRowFixed ? '$' : ''}${row + 1}`
  if (!sheet) return cell
  return `${/^[A-Za-z_]\w*$/.test(sheet) ? sheet : `'${sheet}'`}!${cell}`
}

/** What a cell says after copying it some columns and rows away: `=B2*$C$1` becomes `=B3*$C$1`. */
export function moveFormula(raw: string, columns: number, rows: number): string {
  if (!raw.startsWith('=')) return raw
  const formula = raw.slice(1)
  let tokens: Token[]
  try {
    tokens = tokenize(formula)
  } catch {
    return raw
  }
  let result = '='
  let position = 0
  for (const token of tokens) {
    if (token.type !== 'reference') continue
    const { reference } = token
    const column = reference.column + (reference.isColumnFixed ? 0 : columns)
    const row = reference.row + (reference.isRowFixed ? 0 : rows)
    const moved = column < 0 || row < 0 ? '#REF!' : writeReference({ ...reference, column, row })
    result += formula.slice(position, token.start) + moved
    position = token.end
  }
  return result + formula.slice(position)
}

/** The cells and areas that a text names, also while someone is still typing it. */
export function areasIn(raw: string): { sheet?: string; area: Area }[] {
  if (!raw.startsWith('=')) return []
  let tokens: Token[]
  try {
    tokens = tokenize(raw.slice(1))
  } catch {
    return []
  }
  const areas: { sheet?: string; area: Area }[] = []
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'reference') continue
    const { sheet } = token.reference
    const isEnd = index > 1 && isColon(tokens[index - 1]) && tokens[index - 2]!.type === 'reference'
    if (isEnd) areas.at(-1)!.area.to = token.reference
    else areas.push({ ...(sheet && { sheet }), area: { from: token.reference, to: token.reference } })
  }
  return areas
}

const isColon = (token: Token | undefined) => token?.type === 'symbol' && token.value === ':'
