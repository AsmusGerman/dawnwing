export type Format = 'text' | 'whole' | 'decimal' | 'percent'

/** How a row looks. */
export type RowStyle = 'title' | 'months' | 'group' | 'total' | 'plain'

export interface RowPlan {
  cells: string[]
  format: Format
  style: RowStyle
  /** Columns that look different from the rest of the row. */
  formats?: { [column: number]: Format }
}

export interface SheetPlan {
  name: string
  columns: number
  rows: RowPlan[]
}
