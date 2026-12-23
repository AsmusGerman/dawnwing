import { normalize, type Area } from '../formula/references'

/** Sizes in pixels. They are fixed, so that we know where a cell is without asking the page. */
export const NUMBERS = 40
export const NAME_COLUMN = 196
export const COLUMN = 84
export const ROW = 26
export const HEADER = 24

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Where an area is in the sheet. One pixel more on two sides, to cover the lines around it. */
export function boxOf(area: Area): Box {
  const { from, to } = normalize(area)
  const start = leftOf(from.column)
  return {
    left: start - 1,
    top: HEADER + from.row * ROW - 1,
    width: leftOf(to.column + 1) - start + 1,
    height: (to.row - from.row + 1) * ROW + 1,
  }
}

function leftOf(column: number): number {
  return column === 0 ? NUMBERS : NUMBERS + NAME_COLUMN + (column - 1) * COLUMN
}
