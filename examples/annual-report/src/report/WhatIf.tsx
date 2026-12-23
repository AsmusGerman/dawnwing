import { component, css, inject } from 'dawnwing'
import { at } from '../workbook/company.model'
import { WorkbookContext } from '../workbook/workbook.store'

const styles = css`
  :scope {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: 0.75rem 1.5rem;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0 0 0.5rem;
    font-weight: 650;
  }
  label {
    display: grid;
    grid-template-columns: 1fr auto;
    font-size: 0.8125rem;
  }
  b {
    font-variant-numeric: tabular-nums;
  }
  input {
    grid-column: 1 / -1;
    width: 100%;
    margin: 0.35rem 0 0;
    accent-color: #257de0;
  }
`

const QUESTIONS = [
  { label: 'Prices', row: 4 },
  { label: 'Cost of parts', row: 5 },
  { label: 'Bikes sold', row: 6 },
]

const sayChange = (change: number) => `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(Math.round(change * 100))}%`

/** Sliders for three cells of the assumptions. They only type into the sheet, like a person would. */
export const WhatIf = component(() => {
  const book = inject(WorkbookContext)

  return (
    <fieldset class={styles}>
      <legend>What if these had been different?</legend>
      {QUESTIONS.map(({ label, row }) => {
        const { sheet, address } = at('Assumptions', 1, row)
        const cell = book.cell(sheet, address)
        const change = () => book.number(sheet, address)
        let before: string | undefined
        return (
          <label>
            {label} <b>{sayChange(change())}</b>
            <input
              type="range"
              min={-20}
              max={20}
              step={1}
              value={Math.round(change() * 100)}
              onInput={(event) => {
                before ??= cell.raw.get()
                book.preview(cell, `${event.currentTarget.value}%`)
              }}
              onChange={() => {
                if (before !== undefined) book.commit(cell, before)
                before = undefined
              }}
            />
          </label>
        )
      })}
    </fieldset>
  )
})
