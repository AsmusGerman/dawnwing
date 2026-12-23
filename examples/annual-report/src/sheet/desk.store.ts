import { createContext, signal } from 'dawnwing'
import type { Place } from '../workbook/company.model'
import type { Address, Area } from '../formula/references'
import { addressesIn, addressName, normalize } from '../formula/references'
import { moveFormula } from '../formula/tokens'
import type { SheetPlan } from '../workbook/workbook.model'
import type { Cell, Workbook } from '../workbook/workbook.store'

/** What someone is typing, and where it will go. */
export interface Draft {
  cell: Cell
  text: string
}

/** `from` is where the selection began, and `to` where it goes to. The first is the active cell. */
type Selection = Area

const START: Selection = { from: { column: 1, row: 2 }, to: { column: 1, row: 2 } }

export type Desk = ReturnType<typeof createDesk>

export const DeskContext = createContext<Desk>('desk')

/** What the person is doing with the workbook: which sheet is open, what is selected and typed. */
export function createDesk(book: Workbook) {
  const sheet = signal<SheetPlan>(book.sheets[0]!)
  const selection = signal<Selection>(START)
  /** The cell that has to be visible. */
  const inSight = signal<Address>(START.from)
  const draft = signal<Draft | undefined>(undefined)
  let copied: { text: string; from: Address; cells: string[][] } | undefined

  const active = () => book.cell(sheet.get().name, selection.get().from)

  function inside({ column, row }: Address): Address {
    const { columns, rows } = sheet.get()
    return {
      column: Math.min(Math.max(column, 0), columns - 1),
      row: Math.min(Math.max(row, 0), rows.length - 1),
    }
  }

  function select(address: Address): void {
    const at = inside(address)
    selection.set({ from: at, to: at })
    inSight.set(at)
  }

  function extendTo(address: Address): void {
    const to = inside(address)
    selection.set({ from: selection.get().from, to })
    inSight.set(to)
  }

  function open(next: SheetPlan): void {
    finish()
    sheet.set(next)
    select(START.from)
  }

  /** Shows where a number in the report comes from. */
  function show({ sheet: name, area }: Place): void {
    open(book.sheets.find((it) => it.name === name)!)
    selection.set(area)
    inSight.set(area.from)
  }

  function write(text = active().raw.get()): void {
    draft.set({ cell: active(), text })
  }

  /** Puts what was typed in its cell. */
  function finish(): void {
    const typed = draft.get()
    if (!typed) return
    draft.set(undefined)
    book.edit([{ cell: typed.cell, raw: typed.text }])
  }

  const selectedCells = () => addressesIn(selection.get()).map((address) => book.cell(sheet.get().name, address))

  function clear(): void {
    book.edit(selectedCells().map((cell) => ({ cell, raw: '' })))
  }

  /** Returns the selection as text that other spreadsheets understand. */
  function copy(textOf: (cell: Cell) => string): string {
    const { from, to } = normalize(selection.get())
    const cells: string[][] = []
    const lines: string[] = []
    for (let row = from.row; row <= to.row; row++) {
      const line = Array.from({ length: to.column - from.column + 1 }, (_, index) =>
        book.cell(sheet.get().name, { column: from.column + index, row }),
      )
      cells.push(line.map((cell) => cell.raw.get()))
      lines.push(line.map(textOf).join('\t'))
    }
    copied = { text: lines.join('\n'), from, cells }
    return copied.text
  }

  /** Our own cells keep their formulas, moved to the new place. One cell fills the whole selection. */
  function paste(text: string): void {
    const normalized = text.replaceAll('\r', '').replace(/\n$/, '')
    const own = copied?.text === normalized ? copied : undefined
    const source = own?.cells ?? normalized.split('\n').map((line) => line.split('\t'))
    const { from, to } = normalize(selection.get())
    const isOne = source.length === 1 && source[0]!.length === 1
    const targets = isOne
      ? addressesIn({ from, to })
      : source.flatMap((line, row) => line.map((_, column) => ({ column: from.column + column, row: from.row + row })))

    const { columns, rows } = sheet.get()
    const edits = targets.flatMap((address) => {
      if (address.column >= columns || address.row >= rows.length) return []
      const [row, column] = isOne ? [0, 0] : [address.row - from.row, address.column - from.column]
      const raw = source[row]![column]!
      if (!own) return [{ cell: book.cell(sheet.get().name, address), raw }]
      const moved = moveFormula(raw, address.column - (own.from.column + column), address.row - (own.from.row + row))
      return [{ cell: book.cell(sheet.get().name, address), raw: moved }]
    })
    book.edit(edits)
    if (!isOne) selection.set({ from, to: inside({ column: from.column + source[0]!.length - 1, row: from.row + source.length - 1 }) })
  }

  return { sheet, selection, inSight, draft, active, select, extendTo, open, show, write, finish, clear, copy, paste, selectedCells }
}

export function selectionName(selection: Selection): string {
  const { from, to } = normalize(selection)
  const start = addressName(from)
  const end = addressName(to)
  return start === end ? start : `${start}:${end}`
}
