/** Where a cell is. Both count from 0: `B3` is column 1, row 2. */
export interface Address {
  column: number
  row: number
}

/** A cell as it is written in a formula. `$` keeps a part the same when the formula is copied. */
export interface Reference extends Address {
  sheet?: string
  isColumnFixed: boolean
  isRowFixed: boolean
}

export function columnName(column: number): string {
  const last = String.fromCharCode(65 + (column % 26))
  return column < 26 ? last : columnName(Math.floor(column / 26) - 1) + last
}

export function addressName({ column, row }: Address): string {
  return columnName(column) + (row + 1)
}

export function parseReference(text: string): Reference | undefined {
  const match = /^(\$?)([A-Za-z]{1,2})(\$?)([1-9]\d{0,3})$/.exec(text)
  if (!match) return undefined
  const [, columnMark, letters, rowMark, digits] = match
  const column = [...letters!.toUpperCase()].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1
  return { column, row: Number(digits) - 1, isColumnFixed: columnMark === '$', isRowFixed: rowMark === '$' }
}

export interface Area {
  from: Address
  to: Address
}

/** The same area, with `from` at the top left. */
export function normalize({ from, to }: Area): Area {
  return {
    from: { column: Math.min(from.column, to.column), row: Math.min(from.row, to.row) },
    to: { column: Math.max(from.column, to.column), row: Math.max(from.row, to.row) },
  }
}

export function addressesIn(area: Area): Address[] {
  const { from, to } = normalize(area)
  const addresses: Address[] = []
  for (let row = from.row; row <= to.row; row++) {
    for (let column = from.column; column <= to.column; column++) addresses.push({ column, row })
  }
  return addresses
}
