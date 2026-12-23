import { component, css, each, inject, when } from 'dawnwing'
import { DeskContext, selectionName } from '../desk'
import { CellError } from '../formula/values'
import { WorkbookContext } from '../workbook'
import { Grid } from './Grid'

const styles = css`
  :scope {
    display: grid;
    grid-template-rows: auto 1fr auto;
    min-height: 0;
    min-width: 0;
  }
  .bar {
    display: grid;
    grid-template-columns: 5.5rem 1fr auto auto;
    border-bottom: 1px solid #d5dce2;
    background: white;
  }
  .bar > * {
    min-width: 0;
    border: 0;
    border-right: 1px solid #d5dce2;
    padding: 0.5rem 0.75rem;
    font: inherit;
    font-size: 0.875rem;
    background: none;
    color: inherit;
  }
  .bar button {
    cursor: pointer;
  }
  .bar button:hover:enabled {
    background: #edf3fa;
  }
  .bar button:disabled {
    color: #8b98a3;
    cursor: default;
  }
  output {
    font-variant-numeric: tabular-nums;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 1.5rem;
    border-top: 1px solid #d5dce2;
    background: #f2f5f7;
    font-size: 0.8125rem;
  }
  [role='tablist'] {
    display: flex;
    overflow-x: auto;
  }
  [role='tab'] {
    border: 0;
    border-right: 1px solid #d5dce2;
    padding: 0.55rem 0.9rem;
    background: none;
    color: #44525e;
    font: inherit;
    cursor: pointer;
  }
  [role='tab']:hover {
    background: #e6ecf1;
  }
  [role='tab'][aria-selected='true'] {
    background: white;
    color: #17212b;
    font-weight: 650;
    box-shadow: inset 0 -2px #257de0;
  }
  .status {
    padding: 0.55rem 0.9rem;
    color: #44525e;
    font-variant-numeric: tabular-nums;
  }
  :is(button, input):focus-visible {
    outline: 2px solid #257de0;
    outline-offset: -2px;
  }
`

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
