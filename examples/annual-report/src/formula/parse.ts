import type { Area, Reference } from './references'
import { tokenize, type Token } from './tokens'
import { CellError } from './values'

export type Operator = '+' | '-' | '*' | '/' | '^' | '&' | '=' | '<>' | '<' | '>' | '<=' | '>='

export type Expression =
  | { type: 'value'; value: number | string | boolean }
  | { type: 'cell'; reference: Reference }
  | { type: 'area'; sheet?: string; area: Area }
  | { type: 'call'; name: string; inputs: Expression[] }
  | { type: 'negative'; of: Expression }
  | { type: 'operation'; operator: Operator; left: Expression; right: Expression }

/** From what binds least to what binds most. */
const LEVELS: Operator[][] = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']]

/** Reads a formula, without its `=`. */
export function parseFormula(formula: string): Expression {
  const tokens = tokenize(formula)
  let position = 0

  const fail = (expected: string): never => {
    const token = tokens[position]
    const found = token ? `found "${formula.slice(token.start, token.end)}"` : 'the formula ends'
    throw new CellError('#ERROR!', `Expected ${expected}, but ${found}.`)
  }
  const isSymbol = (token: Token | undefined, value: string) => token?.type === 'symbol' && token.value === value
  const take = (value: string): boolean => {
    if (!isSymbol(tokens[position], value)) return false
    position++
    return true
  }

  function readLevel(level: number): Expression {
    const operators = LEVELS[level]
    if (!operators) return readSigned()
    let left = readLevel(level + 1)
    for (;;) {
      const operator = operators.find(take)
      if (!operator) return left
      left = { type: 'operation', operator, left, right: readLevel(level + 1) }
    }
  }

  function readSigned(): Expression {
    if (take('-')) return { type: 'negative', of: readSigned() }
    if (take('+')) return readSigned()
    let value = readValue()
    while (take('%')) {
      value = { type: 'operation', operator: '/', left: value, right: { type: 'value', value: 100 } }
    }
    return value
  }

  function readValue(): Expression {
    const token = tokens[position]
    if (!token) return fail('a value')
    if (token.type === 'number' || token.type === 'text') {
      position++
      return { type: 'value', value: token.value }
    }
    if (token.type === 'reference') {
      position++
      return readArea(token.reference)
    }
    if (token.type === 'name') {
      position++
      return readName(token.value)
    }
    if (!take('(')) return fail('a value')
    const inner = readLevel(0)
    if (!take(')')) fail('")"')
    return inner
  }

  function readArea(from: Reference): Expression {
    if (!take(':')) return { type: 'cell', reference: from }
    const token = tokens[position++]
    if (token?.type !== 'reference') {
      position--
      return fail('the last cell of the area')
    }
    return { type: 'area', ...(from.sheet && { sheet: from.sheet }), area: { from, to: token.reference } }
  }

  function readName(name: string): Expression {
    if (name === 'TRUE' || name === 'FALSE') return { type: 'value', value: name === 'TRUE' }
    if (!take('(')) throw new CellError('#NAME?', `There is nothing called "${name}".`)
    const inputs: Expression[] = []
    if (take(')')) return { type: 'call', name, inputs }
    do inputs.push(readLevel(0))
    while (take(',') || take(';'))
    if (!take(')')) fail('")"')
    return { type: 'call', name, inputs }
  }

  const expression = readLevel(0)
  if (position < tokens.length) fail('an operator')
  return expression
}

/** Every cell and area that a formula mentions, in the order that they are written. */
export function mentionsIn(expression: Expression): { sheet?: string; area: Area }[] {
  switch (expression.type) {
    case 'value':
      return []
    case 'cell': {
      const { reference } = expression
      return [{ ...(reference.sheet && { sheet: reference.sheet }), area: { from: reference, to: reference } }]
    }
    case 'area':
      return [expression]
    case 'call':
      return expression.inputs.flatMap(mentionsIn)
    case 'negative':
      return mentionsIn(expression.of)
    case 'operation':
      return [...mentionsIn(expression.left), ...mentionsIn(expression.right)]
  }
}
