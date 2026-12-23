import { component, each, inject, when } from 'dawnwing'
import { DeskContext, selectionName } from './desk.store'
import { CellError } from '../formula/values'
import { WorkbookContext } from '../workbook/workbook.store'
import { Grid } from './Grid'
import styles from './Sheet.css?scoped'

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

export const Sheet = component(() => {
  const book = inject(WorkbookContext)
  const desk = inject(DeskContext)
  const tabs = each(() => book.sheets, (sheet) => sheet.name)

  /** Below the sheet: what is wrong with the cell, or what the selected numbers add up to. */
  const status = when(() => {
    const cells = desk.selectedCells()
    const value = desk.active().value.get()
    if (cells.length === 1) return value instanceof CellError ? value.message : ''
    const numbers = cells.map((cell) => cell.value.get()).filter((value) => typeof value === 'number')
    if (numbers.length < 2) return ''
    const sum = numbers.reduce((total, value) => total + value, 0)
    return `Sum ${number.format(sum)}, average ${number.format(sum / numbers.length)}, ${numbers.length} numbers`
  })

  return (
    <section class={styles} aria-label="Workbook">
      <div class="bar">
        <output aria-label="Selected">{selectionName(desk.selection.get())}</output>
        <input
          aria-label="Content of the cell"
          spellcheck={false}
          autocomplete="off"
          value={desk.draft.get()?.text ?? desk.active().raw.get()}
          onFocus={() => desk.draft.get() ?? desk.write()}
          onInput={(event) => desk.write(event.currentTarget.value)}
          onBlur={desk.finish}
          onKeydown={(event) => {
            if (event.key === 'Escape') desk.draft.set(undefined)
            if (event.key === 'Escape' || event.key === 'Enter') event.currentTarget.blur()
          }}
        />
        <button type="button" disabled={!book.canUndo.get()} onClick={book.undo}>
          Undo
        </button>
        <button type="button" disabled={!book.canRedo.get()} onClick={book.redo}>
          Redo
        </button>
      </div>
      <Grid />
      <footer>
        <div role="tablist" aria-label="Sheets">
          <tabs.items>
            {(sheet) => (
              <button
                type="button"
                role="tab"
                aria-selected={desk.sheet.get().name === sheet.get().name}
                onClick={() => desk.open(sheet.get())}
              >
                {sheet.get().name}
              </button>
            )}
          </tabs.items>
        </div>
        <status.yes>{(text) => <div class="status">{text.get()}</div>}</status.yes>
      </footer>
    </section>
  )
})
