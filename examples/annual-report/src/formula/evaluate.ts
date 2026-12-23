import type { Expression, Operator } from './parse'
import { addressesIn, type Address } from './references'
import { CellError, toNumber, toText, type Value } from './values'

/** Gives the value of a cell. Without a sheet, it is the one that the formula is on. */
export type ReadCell = (address: Address, sheet?: string) => Value

/** Calculates a formula. Throws a `CellError` if that is not possible. */
export function evaluate(expression: Expression, read: ReadCell): Value {
  switch (expression.type) {
    case 'value':
      return expression.value
    case 'cell':
      return passError(read(expression.reference, expression.reference.sheet))
    case 'area':
      throw new CellError('#VALUE!', 'An area needs a function around it, such as SUM.')
    case 'negative':
      return -toNumber(evaluate(expression.of, read))
    case 'operation':
      return operate(expression.operator, evaluate(expression.left, read), evaluate(expression.right, read))
    case 'call':
      return call(expression.name, expression.inputs, read)
  }
}

function passError(value: Value): Value {
  if (value instanceof CellError) throw value
  return value
}

function operate(operator: Operator, left: Value, right: Value): Value {
  switch (operator) {
    case '+':
      return toNumber(left) + toNumber(right)
    case '-':
      return toNumber(left) - toNumber(right)
    case '*':
      return toNumber(left) * toNumber(right)
    case '/':
      return divide(toNumber(left), toNumber(right))
    case '^':
      return toNumber(left) ** toNumber(right)
    case '&':
      return toText(left) + toText(right)
    case '=':
      return compare(left, right) === 0
    case '<>':
      return compare(left, right) !== 0
    case '<':
      return compare(left, right) < 0
    case '>':
      return compare(left, right) > 0
    case '<=':
      return compare(left, right) <= 0
    case '>=':
      return compare(left, right) >= 0
  }
}

function divide(left: number, right: number): number {
  if (right === 0) throw new CellError('#DIV/0!', 'This divides by zero, or by an empty cell.')
  return left / right
}

function compare(left: Value, right: Value): number {
  if (typeof left === 'string' && typeof right === 'string') return left.localeCompare(right, 'en', { sensitivity: 'base' })
  if (typeof left === 'string') return left === '' && right === null ? 0 : 1
  if (typeof right === 'string') return right === '' && left === null ? 0 : -1
  return toNumber(left) - toNumber(right)
}

type Call = (inputs: Expression[], read: ReadCell) => Value

/** All values of the inputs. An area gives one per cell. */
function valuesOf(inputs: Expression[], read: ReadCell): Value[] {
  return inputs.flatMap((input) => {
    if (input.type !== 'area') return [evaluate(input, read)]
    return addressesIn(input.area).map((address) => passError(read(address, input.sheet)))
  })
}

/** As in other spreadsheets, text and empty cells do not count. */
function numbersOf(inputs: Expression[], read: ReadCell): number[] {
  return valuesOf(inputs, read).filter((value) => typeof value === 'number')
}

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0)

/** For functions that take an exact number of inputs. */
function withInputs(least: number, most: number, run: Call): Call {
  return (inputs, read) => {
    if (inputs.length >= least && inputs.length <= most) return run(inputs, read)
    const wanted = least === most ? `${least}` : `${least} to ${most}`
    throw new CellError('#VALUE!', `This function needs ${wanted} inputs, not ${inputs.length}.`)
  }
}

const math = (run: (...numbers: number[]) => number, least = 1, most = least) =>
  withInputs(least, most, (inputs, read) => run(...inputs.map((input) => toNumber(evaluate(input, read)))))

function round(number: number, digits = 0): number {
  const factor = 10 ** digits
  return (Math.sign(number) * Math.round(Math.abs(number) * factor)) / factor
}

const FUNCTIONS: Record<string, Call> = {
  SUM: (inputs, read) => sum(numbersOf(inputs, read)),
  AVERAGE(inputs, read) {
    const numbers = numbersOf(inputs, read)
    return divide(sum(numbers), numbers.length)
  },
  MIN: (inputs, read) => numbersOf(inputs, read).reduce((a, b) => Math.min(a, b), Infinity),
  MAX: (inputs, read) => numbersOf(inputs, read).reduce((a, b) => Math.max(a, b), -Infinity),
  COUNT: (inputs, read) => numbersOf(inputs, read).length,
  COUNTA: (inputs, read) => valuesOf(inputs, read).filter((value) => value !== null).length,
  ABS: math(Math.abs),
  SQRT: math(Math.sqrt),
  ROUND: math(round, 1, 2),
  POWER: math((base, exponent) => base ** exponent!, 2),
  MOD: math((a, b) => a - b! * Math.floor(divide(a, b!)), 2),
  // The payment that ends a loan: rate per period, number of periods, amount.
  PMT: math((rate, periods, amount) => {
    if (rate === 0) return divide(-amount!, periods!)
    return divide(-amount! * rate, 1 - (1 + rate) ** -periods!)
  }, 3),
  // Only the chosen side is calculated.
  IF: withInputs(2, 3, ([condition, yes, no], read) => {
    if (toNumber(evaluate(condition!, read)) !== 0) return evaluate(yes!, read)
    return no ? evaluate(no, read) : false
  }),
  IFERROR: withInputs(2, 2, ([input, instead], read) => {
    try {
      return evaluate(input!, read)
    } catch (error) {
      // A circle has no value to begin with, so hiding it would only move the problem.
      if (!(error instanceof CellError) || error.code === '#CYCLE!') throw error
      return evaluate(instead!, read)
    }
  }),
  AND: (inputs, read) => valuesOf(inputs, read).every((value) => toNumber(value) !== 0),
  OR: (inputs, read) => valuesOf(inputs, read).some((value) => toNumber(value) !== 0),
  NOT: withInputs(1, 1, ([input], read) => toNumber(evaluate(input!, read)) === 0),
  SUMPRODUCT: withInputs(2, 2, ([first, second], read) => {
    const a = valuesOf([first!], read)
    const b = valuesOf([second!], read)
    if (a.length !== b.length) throw new CellError('#VALUE!', 'Both areas need the same size.')
    return sum(a.map((value, index) => toNumber(value) * toNumber(b[index]!)))
  }),
}

export const functionNames = Object.keys(FUNCTIONS)

function call(name: string, inputs: Expression[], read: ReadCell): Value {
  const run = Object.hasOwn(FUNCTIONS, name) ? FUNCTIONS[name] : undefined
  if (!run) throw new CellError('#NAME?', `There is no function "${name}".`)
  const value = run(inputs, read)
  if (typeof value === 'number' && !Number.isFinite(value)) return 0
  return value
}
