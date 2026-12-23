export type ErrorCode = '#ERROR!' | '#NAME?' | '#REF!' | '#VALUE!' | '#DIV/0!' | '#CYCLE!'

/** Why a cell has no value. Whatever uses the cell gets the same error. */
export class CellError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message)
  }
}

/** What a cell can hold. Null is an empty cell. */
export type Value = number | string | boolean | null | CellError

/** What a person typed: `1,250`, `12%` and `true` are not text. */
export function readInput(raw: string): Value {
  const text = raw.trim()
  if (text === '') return null
  if (/^(true|false)$/i.test(text)) return text.toLowerCase() === 'true'
  if (/^[-+]?(\d{1,3}(,\d{3})+|\d+|(?=\.))(\.\d+)?%?$/.test(text)) {
    const number = Number(text.replace(/[,%]/g, ''))
    return text.endsWith('%') ? number / 100 : number
  }
  return raw
}

export function toNumber(value: Value): number {
  if (value instanceof CellError) throw value
  if (value === null) return 0
  if (typeof value === 'boolean') return Number(value)
  if (typeof value === 'number') return value
  const number = readInput(value)
  if (typeof number === 'number') return number
  throw new CellError('#VALUE!', `"${value}" is not a number.`)
}

export function toText(value: Value): string {
  if (value instanceof CellError) throw value
  return value === null ? '' : typeof value === 'boolean' ? String(value).toUpperCase() : String(value)
}
