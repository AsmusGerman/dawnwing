import type { Desk } from './desk.store'
import type { Workbook } from '../workbook/workbook.store'

const STEPS: Record<string, [columns: number, rows: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  PageUp: [0, -15],
  PageDown: [0, 15],
  Home: [-Infinity, 0],
  End: [Infinity, 0],
}

/** The keys that people know from other spreadsheets. */
export function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLElement }, desk: Desk, book: Workbook): void {
  if (event.isComposing) return
  if (handle(event, desk, book)) event.preventDefault()
}

/** Returns whether the key meant something here. */
function handle(event: KeyboardEvent & { currentTarget: HTMLElement }, desk: Desk, book: Workbook): boolean {
  const { key, shiftKey } = event
  const { from, to } = desk.selection.get()

  if (desk.draft.get()) {
    if (key !== 'Enter' && key !== 'Tab' && key !== 'Escape') return false
    if (key === 'Escape') desk.draft.set(undefined)
    else desk.finish()
    event.currentTarget.focus({ preventScroll: true })
    if (key === 'Enter') desk.select({ column: from.column, row: from.row + (shiftKey ? -1 : 1) })
    if (key === 'Tab') desk.select({ column: from.column + (shiftKey ? -1 : 1), row: from.row })
    return true
  }

  if (event.ctrlKey || event.metaKey) {
    if (key.toLowerCase() === 'z') return shiftKey ? book.redo() : book.undo(), true
    if (key.toLowerCase() === 'y') return book.redo(), true
    return false
  }

  const step = STEPS[key]
  if (step) {
    const start = shiftKey ? to : from
    const next = { column: start.column + step[0], row: start.row + step[1] }
    if (shiftKey) desk.extendTo(next)
    else desk.select(next)
    return true
  }
  if (key === 'Enter' || key === 'F2') return desk.write(), true
  if (key === 'Delete' || key === 'Backspace') return desk.clear(), true
  // Typing replaces what is there. Tab is left alone, so that the keyboard can leave the sheet.
  if (key.length === 1 && !event.altKey) return desk.write(key), true
  return false
}
