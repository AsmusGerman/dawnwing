import { component, each, effect, inject, onMount, when, type ReadonlySignal } from 'dawnwing'
import { DeskContext } from './desk.store'
import { formatValue } from '../workbook/format'
import { addressName, columnName, normalize, type Address, type Area } from '../formula/references'
import { areasIn } from '../formula/tokens'
import { CellError } from '../formula/values'
import type { SheetPlan } from '../workbook/workbook.model'
import { WorkbookContext, type Cell } from '../workbook/workbook.store'
import { boxOf, HEADER, NAME_COLUMN, NUMBERS, COLUMN, ROW, type Box } from './measures'
import { onKeyDown } from './keys'
import styles from './Grid.css?scoped'

/** The same sizes for the styles as for the boxes that we draw. */
const SIZES = {
  '--header': `${HEADER}px`,
  '--row': `${ROW}px`,
  '--numbers': `${NUMBERS}px`,
  '--name-column': `${NAME_COLUMN}px`,
}

/** What the active formula uses gets these, in order. After five, they start again. */
const USED_COLORS = ['#e76624', '#008a17', '#6a4ce2', '#d23f82', '#8a6100']

export const Grid = component(() => {
  const book = inject(WorkbookContext)
  const desk = inject(DeskContext)
  const sheets = each(() => [desk.sheet.get()], (sheet) => sheet.name)
  const editing = when(() => desk.draft.get())
  const usedAreas = each(
    () => {
      const { name } = desk.sheet.get()
      return areasIn(desk.draft.get()?.text ?? desk.active().raw.get()).filter((it) => (it.sheet ?? name) === name)
    },
    (_, index) => index, // doctor-ignore index-as-key: the color belongs to the position
  )
  let grid!: HTMLElement

  const isRange = when(() => {
    const { from, to } = desk.selection.get()
    return from.column !== to.column || from.row !== to.row
  })

  onMount(() => grid.focus({ preventScroll: true }))

  effect(() => {
    desk.sheet.get()
    const address = desk.inSight.get()
    requestAnimationFrame(() => cellElement(address)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
  })

  const cellElement = (address: Address) => grid.querySelector(`#${idOf(address)}`)

  function addressAt(event: Event): Address | undefined {
    const element = (event.target as Element).closest<HTMLElement>('td')
    return element ? { column: Number(element.dataset.column), row: Number(element.dataset.row) } : undefined
  }

  function onMouseDown(event: MouseEvent): void {
    const address = addressAt(event)
    if (!address || event.button !== 0) return
    const draft = desk.draft.get()
    if (draft && wantsCell(draft.text)) {
      // In the middle of a formula, a click on a cell writes its name.
      event.preventDefault()
      desk.draft.set({ ...draft, text: draft.text + addressName(address) })
      return
    }
    desk.finish()
    if (event.shiftKey) desk.extendTo(address)
    else desk.select(address)
  }

  function onMouseMove(event: MouseEvent): void {
    const address = event.buttons === 1 && !desk.draft.get() && addressAt(event)
    const { to } = desk.selection.get()
    if (address && (address.column !== to.column || address.row !== to.row)) desk.extendTo(address)
  }

  const shownText = (cell: Cell) => {
    const row = desk.sheet.get().rows[cell.address.row]!
    return formatValue(cell.value.get(), row.formats?.[cell.address.column] ?? row.format)
  }

  function onCopy(event: ClipboardEvent): void {
    if (desk.draft.get()) return
    event.preventDefault()
    event.clipboardData?.setData('text/plain', desk.copy(shownText))
  }

  function onPaste(event: ClipboardEvent): void {
    if (desk.draft.get()) return
    event.preventDefault()
    desk.paste(event.clipboardData?.getData('text/plain') ?? '')
  }

  return (
    <div
      class={styles}
      style={SIZES}
      role="grid"
      tabindex="0"
      aria-label={`Sheet ${desk.sheet.get().name}`}
      aria-activedescendant={idOf(desk.selection.get().from)}
      aria-multiselectable="true"
      ref={(element) => {
        grid = element
        element.addEventListener('copy', onCopy)
        element.addEventListener('paste', onPaste)
      }}
      onKeydown={(event) => onKeyDown(event, desk, book)}
      onMousedown={onMouseDown}
      onMousemove={onMouseMove}
      onDblclick={(event) => addressAt(event) && desk.write()}
    >
      <sheets.items>
        {(sheet) => (
          <div class="page">
            <SheetTable sheet={sheet.get()} />
            <usedAreas.items>
              {(used, index) => (
                <div
                  class={`box used ${layerOf(used.get().area)}`}
                  style={{ ...boxStyle(boxOf(used.get().area)), '--color': USED_COLORS[index.get() % USED_COLORS.length] }}
                />
              )}
            </usedAreas.items>
            <isRange.yes>
              <div class={`box area ${layerOf(desk.selection.get())}`} style={boxStyle(boxOf(desk.selection.get()))} />
            </isRange.yes>
            <div class={`box active ${layerOf(activeArea(desk.selection.get()))}`} style={boxStyle(boxOf(activeArea(desk.selection.get())))} />
            <editing.yes>
              {(draft) => (
                <input
                  class="editor"
                  aria-label={`Content of ${addressName(draft.get().cell.address)}`}
                  spellcheck={false}
                  autocomplete="off"
                  value={draft.get().text}
                  style={boxStyle(boxOf(activeArea({ from: draft.get().cell.address, to: draft.get().cell.address })))}
                  ref={(input) => onMount(() => document.activeElement === grid && input.focus())}
                  onInput={(event) => desk.draft.set({ ...draft.get(), text: event.currentTarget.value })}
                  onBlur={desk.finish}
                />
              )}
            </editing.yes>
          </div>
        )}
      </sheets.items>
    </div>
  )
})

/** The table of one sheet. Its shape is fixed, so only the cells follow signals. */
const SheetTable = component<{ sheet: SheetPlan }>(({ sheet }) => {
  const book = inject(WorkbookContext)
  const desk = inject(DeskContext)
  const { name, columns, rows } = sheet.get()
  const columnIndexes = Array.from({ length: columns }, (_, index) => index)
  const selected = () => normalize(desk.selection.get())

  return (
    <table role="presentation">
      <colgroup>
        <col style={`width: ${NUMBERS}px`} />
        {columnIndexes.map((column) => (
          <col style={`width: ${column === 0 ? NAME_COLUMN : COLUMN}px`} />
        ))}
      </colgroup>
      <thead>
        <tr role="row">
          <th />
          {columnIndexes.map((column) => (
            <th
              role="columnheader"
              classList={{ in: selected().from.column <= column && column <= selected().to.column }}
            >
              {columnName(column)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((plan, row) => (
          <tr role="row" class={plan.style}>
            <th role="rowheader" classList={{ in: selected().from.row <= row && row <= selected().to.row }}>
              {row + 1}
            </th>
            {columnIndexes.map((column) => (
              <SheetCell
                cell={book.cell(name, { column, row })}
                format={plan.formats?.[column] ?? plan.format}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
})

const SheetCell = component<{ cell: Cell; format: SheetPlan['rows'][number]['format'] }>(({ cell, format }) => {
  const { address, raw, value } = cell.get()
  let element!: HTMLElement

  flashOnChange(value, () => element)

  return (
    <td
      ref={(it) => (element = it)}
      role="gridcell"
      id={idOf(address)}
      data-column={address.column}
      data-row={address.row}
      classList={{
        words: typeof value.get() === 'string',
        typed: typeof value.get() === 'number' && !raw.get().startsWith('='),
        broken: value.get() instanceof CellError,
      }}
      title={(value.get() as Partial<CellError> | null)?.message ?? ''}
    >
      {formatValue(value.get(), format.get())}
    </td>
  )
})

const isCalm = matchMedia('(prefers-reduced-motion: reduce)')

/** Lights up what was calculated again, so that you see how far a change reaches. */
function flashOnChange(value: ReadonlySignal<unknown>, element: () => HTMLElement): void {
  let isFirst = true
  effect(() => {
    value.get()
    if (!isFirst && !isCalm.matches) {
      element().animate([{ backgroundColor: '#ffe08a' }, { backgroundColor: '#ffe08a', offset: 0.3 }, {}], 1100)
    }
    isFirst = false
  })
}

const idOf = ({ column, row }: Address) => `cell-${columnName(column)}${row + 1}`

const activeArea = ({ from }: Area): Area => ({ from, to: from })

/** The names in the first column stay while you scroll, so what marks them must be above them. */
const layerOf = (area: Area) => (normalize(area).from.column === 0 ? 'names' : '')

const boxStyle = ({ left, top, width, height }: Box) => ({
  left: `${left}px`,
  top: `${top}px`,
  width: `${width}px`,
  height: `${height}px`,
})

/** Whether a formula is at a point where a cell can follow: `=`, `=SUM(`, `=B2+`. */
function wantsCell(text: string): boolean {
  return /^=(.*[-+*/^&=<>(,;:])?\s*$/.test(text)
}
