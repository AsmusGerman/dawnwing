import { computed, createContext, flush, signal, type ReadonlySignal, type Signal } from 'dawnwing'
import { evaluate } from './formula/evaluate'
import { mentionsIn, parseFormula, type Expression } from './formula/parse'
import { addressesIn, addressName, type Address } from './formula/references'
import { CellError, readInput, type Value } from './formula/values'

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

/**
 * One cell. What was typed is a signal, and everything else follows from it. A formula reads the
 * values of other cells, so each cell is calculated again only when a cell that it uses has changed.
 */
export interface Cell {
  readonly sheet: string
  readonly address: Address
  /** What was typed: `=SUM(B2:B4)`. */
  readonly raw: Signal<string>
  /** What it comes to. */
  readonly value: ReadonlySignal<Value>
  /** The formula, if it has one. An error if it cannot be read. */
  readonly formula: ReadonlySignal<Expression | CellError | undefined>
}

export interface Edit {
  cell: Cell
  raw: string
}

interface Step {
  cell: Cell
  before: string
  after: string
}

export interface Work {
  cells: number
  milliseconds: number
}

export type Workbook = ReturnType<typeof createWorkbook>

export const WorkbookContext = createContext<Workbook>('workbook')

export function createWorkbook(plans: SheetPlan[]) {
  const cells = new Map<string, Cell>()
  let calculations = 0
  /** Cells that need their own result. They have no value until someone breaks the circle. */
  const circular = signal<ReadonlySet<Cell>>(new Set())

  const done = signal<Step[][]>([])
  const undone = signal<Step[][]>([])
  const lastWork = signal<Work | undefined>(undefined)

  function cell(sheet: string, address: Address): Cell {
    const key = `${sheet}!${addressName(address)}`
    let found = cells.get(key)
    if (!found) cells.set(key, (found = createCell(sheet, address)))
    return found
  }

  function createCell(sheet: string, address: Address): Cell {
    const plan = plans.find(({ name }) => name === sheet)
    const raw = signal(plan?.rows[address.row]?.cells[address.column] ?? '')
    const formula = computed(() => {
      const text = raw.get()
      if (!text.startsWith('=')) return undefined
      try {
        return parseFormula(text.slice(1))
      } catch (error) {
        return asCellError(error)
      }
    })
    const self: Cell = { sheet, address, raw, formula, value: computed(() => calculate(self)) }
    return self
  }

  function calculate(self: Cell): Value {
    calculations++
    const formula = self.formula.get()
    if (formula === undefined) return readInput(self.raw.get())
    if (formula instanceof CellError) return formula

    if (circular.get().has(self)) {
      return new CellError('#CYCLE!', `${addressName(self.address)} needs its own result, directly or through other cells.`)
    }
    try {
      return evaluate(formula, (address, sheet = self.sheet) => {
        if (!plans.some(({ name }) => name === sheet)) throw new CellError('#REF!', `There is no sheet "${sheet}".`)
        return cell(sheet, address).value.get()
      })
    } catch (error) {
      return asCellError(error)
    }
  }

  /** Every cell that `from` uses, near or far. Includes `from` only if it is in a circle. */
  function everythingBehind(from: Cell): Set<Cell> {
    const found = new Set(inputsOf(from))
    // Also visits what is added on the way.
    for (const current of found) for (const next of inputsOf(current)) found.add(next)
    return found
  }

  /**
   * Finds the circles before anything is calculated. Only an edited cell can close one, because a
   * formula always names what it uses.
   */
  function findCircles(edited: Cell[]): void {
    const known = circular.get()
    const found = new Set<Cell>()
    for (const start of new Set([...known, ...edited])) {
      const behind = everythingBehind(start)
      if (!behind.has(start)) continue
      for (const other of behind) if (other === start || everythingBehind(other).has(start)) found.add(other)
    }
    if (found.size > 0 || known.size > 0) circular.set(found)
  }

  function type(edits: Edit[]): void {
    measure(() => {
      for (const { cell, raw } of edits) cell.raw.set(raw)
      findCircles(edits.map(({ cell }) => cell))
    })
  }

  function inputsOf({ formula, sheet }: Cell): Cell[] {
    const expression = formula.get()
    if (!expression || expression instanceof CellError) return []
    return mentionsIn(expression).flatMap((mention) =>
      addressesIn(mention.area).map((address) => cell(mention.sheet ?? sheet, address)),
    )
  }

  /** Changes something, and measures how much work followed until the page was up to date. */
  function measure(change: () => void): void {
    calculations = 0
    const start = performance.now()
    change()
    flush()
    lastWork.set({ cells: calculations, milliseconds: performance.now() - start })
  }

  /** Types into cells. All edits together are one step to undo. */
  function edit(edits: Edit[]): void {
    const step = edits.map((it) => ({ cell: it.cell, before: it.cell.raw.get(), after: it.raw }))
    if (step.every(({ before, after }) => before === after)) return
    done.set([...done.get(), step])
    undone.set([])
    type(edits)
  }

  /** For a control that is being dragged: changes a cell without a step for each value. */
  function preview(target: Cell, raw: string): void {
    type([{ cell: target, raw }])
  }

  /** Makes one step of what `preview` did. */
  function commit(target: Cell, before: string): void {
    const after = target.raw.get()
    if (before === after) return
    done.set([...done.get(), [{ cell: target, before, after }]])
    undone.set([])
  }

  function undo(): void {
    const step = done.get().at(-1)
    if (!step) return
    done.set(done.get().slice(0, -1))
    undone.set([...undone.get(), step])
    type(step.map((it) => ({ cell: it.cell, raw: it.before })))
  }

  function redo(): void {
    const step = undone.get().at(-1)
    if (!step) return
    undone.set(undone.get().slice(0, -1))
    done.set([...done.get(), step])
    type(step.map((it) => ({ cell: it.cell, raw: it.after })))
  }

  return {
    sheets: plans,
    cell,
    edit,
    preview,
    commit,
    undo,
    redo,
    canUndo: computed(() => done.get().length > 0),
    canRedo: computed(() => undone.get().length > 0),
    lastWork: lastWork as ReadonlySignal<Work | undefined>,
    /** The number in a cell, for a chart. Anything else counts as nothing. */
    number(sheet: string, address: Address): number {
      const value = cell(sheet, address).value.get()
      return typeof value === 'number' ? value : 0
    },
  }
}

function asCellError(error: unknown): CellError {
  if (error instanceof CellError) return error
  throw error
}
