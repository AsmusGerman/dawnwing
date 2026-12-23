import { CellError, type Value } from '../formula/values'
import type { Format } from './workbook.model'

const numbers: Record<Exclude<Format, 'text'>, Intl.NumberFormat> = {
  whole: new Intl.NumberFormat('en', { maximumFractionDigits: 0 }),
  decimal: new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  percent: new Intl.NumberFormat('en', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }),
}

/** What a cell shows. */
export function formatValue(value: Value, format: Format): string {
  if (value === null) return ''
  if (value instanceof CellError) return value.code
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'string') return value
  const text = format === 'text' ? String(Number(value.toPrecision(12))) : numbers[format].format(value)
  // Something that is rounded to nothing is not less than nothing.
  return /[1-9]/.test(text) ? withMinus(text) : text.replace('-', '')
}

const million = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const thousand = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })
const share = new Intl.NumberFormat('en', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** An amount in thousands of euros, as people say it: `€12.41 million`, `€493,000`. */
export function sayMoney(amount: number): string {
  const size = Math.abs(amount)
  return size >= 1000 ? `€${million.format(size / 1000)} million` : `€${thousand.format(Math.round(size) * 1000)}`
}

/** The same for a small place: `€12.41M`, `€470K`. */
export function shortMoney(amount: number): string {
  const size = Math.abs(amount)
  const text = size >= 1000 ? `€${million.format(size / 1000)}M` : `€${thousand.format(size)}K`
  // Not for something that is rounded to nothing.
  return amount < 0 && size >= 0.5 ? `−${text}` : text
}

export function sayShare(value: number): string {
  return withMinus(share.format(value))
}

function withMinus(text: string): string {
  return text.replace('-', '−')
}
