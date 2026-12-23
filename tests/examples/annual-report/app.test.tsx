import { expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { App } from '../../../examples/annual-report/src/App'
import { flush } from '../../../src'
import { render } from '../../helpers'

function open() {
  const page = render(App)
  flush()
  // As wide as on a computer, so that both halves are next to each other.
  page.host.style.width = '1200px'
  const cell = (name: string) => page.find(`#cell-${name}`)
  const button = (name: string) => [...page.host.querySelectorAll('button')].find((it) => it.textContent === name)!
  const press = (name: string) => {
    button(name).click()
    flush()
  }
  const select = (name: string, options: MouseEventInit = {}) => {
    cell(name).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...options }))
    flush()
  }
  const grid = page.find('[role=grid]')
  const key = (name: string, options: KeyboardEventInit = {}) => {
    const target = page.host.querySelector('.editor') ?? grid
    target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...options }))
    flush()
  }
  /** Replaces what is in the active cell. */
  const type = (text: string) => {
    key(text[0]!)
    const editor = page.find<HTMLInputElement>('.editor')
    editor.value = text
    editor.dispatchEvent(new Event('input', { bubbles: true }))
    flush()
    key('Enter')
  }
  return { ...page, grid, cell, button, press, select, key, type, headline: () => page.find('h1').textContent }
}

test('a changed price reaches other sheets, the text and the charts', () => {
  const { cell, press, select, type, headline, host, find } = open()
  expect(headline()).toBe('Sales grew 26.2% to €12.41 million, and left a profit of €493,000.')
  const bar = host.querySelector('svg path')!
  const before = bar.getAttribute('d')

  press('Assumptions')
  select('B9')
  type('3000')
  expect(cell('B9').textContent).toBe('3,000')
  expect(headline()).toBe('Sales grew 41.3% to €13.91 million, and left a profit of €1.85 million.')
  // The same bar, with another height.
  expect(host.querySelector('svg path')).toBe(bar)
  expect(bar.getAttribute('d')).not.toBe(before)
  expect(find('.top').textContent).toMatch(/\d+ cells calculated/)

  press('Undo')
  expect(headline()).toContain('€12.41 million')
})

test('only the cells that depend on a change are calculated', () => {
  const { press, select, type, find } = open()
  press('Sales')
  select('B12')
  type('30')
  const count = Number(/(\d+) cells/.exec(find('[role=status]').textContent!)![1])
  // January's service sales: some rows and columns, out of more than 700 formulas.
  expect(count).toBeGreaterThan(5)
  expect(count).toBeLessThan(140)
})

test('works with the keyboard', () => {
  const { key, find, cell } = open()
  const selected = () => find('output').textContent
  key('ArrowDown')
  key('ArrowRight')
  expect(selected()).toBe('C4')
  key('ArrowRight', { shiftKey: true })
  key('ArrowDown', { shiftKey: true })
  expect(selected()).toBe('C4:D5')
  expect(find('footer').textContent).toContain('4 numbers')
  key('Home')
  key('ArrowLeft')
  expect(selected()).toBe('A4')
  key('F2')
  expect(find<HTMLInputElement>('.editor').value).toBe('Direct costs')
  key('Escape')
  key('Delete')
  expect(cell('A4').textContent).toBe('')
  key('z', { ctrlKey: true })
  expect(cell('A4').textContent).toBe('Direct costs')
})

test('frames what a formula uses, and a click writes the name of a cell', () => {
  const { press, select, key, host, find, cell } = open()
  press('Sales')
  select('B6')
  expect(host.querySelectorAll('.used').length).toBe(1)
  select('B7')
  key('=')
  select('B3')
  const editor = find<HTMLInputElement>('.editor')
  expect(editor.value).toBe('=B3')
  expect(host.querySelectorAll('.used').length).toBe(1)
  key('Enter')
  expect(cell('B7').textContent).toBe('96')
})

test('a circle is named, and the report does not show wrong numbers', () => {
  const { press, select, type, find, host, headline, cell } = open()
  press('Sales')
  select('B3')
  type('=B6')
  expect(cell('B3').textContent).toBe('#CYCLE!')
  expect(host.querySelector('h1')).toBeNull()
  expect(find('.problem').textContent).toContain('Result, N3, which says #CYCLE!')
  press('Undo the last change')
  expect(headline()).toContain('€12.41 million')
  expect(cell('B3').textContent).toBe('96')
})

test('copies formulas, and pastes from other programs', () => {
  const { press, select, grid, cell } = open()
  const clipboard = (type: 'copy' | 'paste', text = '') => {
    const event = new ClipboardEvent(type, { bubbles: true, cancelable: true })
    // Browsers do not agree on what a script may do with a clipboard that it made itself.
    const clipboardData = { getData: () => text, setData: (_: string, copied: string) => (text = copied) }
    Object.defineProperty(event, 'clipboardData', { value: clipboardData })
    grid.dispatchEvent(event)
    flush()
    return text
  }
  press('Sales')
  select('B6')
  const text = clipboard('copy')
  expect(text).toBe('171')
  select('B7')
  select('D7', { shiftKey: true })
  clipboard('paste', text)
  // Each one adds the three cells above the row that is above it.
  expect(['B7', 'C7', 'D7'].map((name) => cell(name).textContent)).toEqual(['246', '298', '581'])
  clipboard('paste', '1\t2,000\r\n3%\t\r\n')
  expect(['B7', 'C7', 'B8', 'D7'].map((name) => cell(name).textContent)).toEqual(['1', '2000', '0.03', '581'])
})

test('sliders change cells, as one step to undo', () => {
  const { find, headline, button, press, cell } = open()
  const slider = find<HTMLInputElement>('input[type=range]')
  for (const value of ['1', '3', '5']) {
    slider.value = value
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  }
  slider.dispatchEvent(new Event('change', { bubbles: true }))
  flush()
  expect(headline()).toContain('€13.01 million')
  press('Undo')
  expect(headline()).toContain('€12.41 million')
  expect(button('Undo').disabled).toBe(true)
  press('Assumptions')
  expect(cell('B4').textContent).toBe('0.0%')
})

test('the charts can be read with the keyboard, and lead to their cells', async () => {
  const { host, find, button } = open()
  const chart = host.querySelector('svg')!
  chart.focus()
  await userEvent.keyboard('{ArrowRight}{ArrowRight}')
  flush()
  expect(find('.tip').textContent).toContain('Feb 2026')
  button('Show the cells').click()
  flush()
  expect(find('output').textContent).toBe('B9:M12')
  expect(find('[role=grid]').getAttribute('aria-label')).toBe('Sheet Sales')
})
