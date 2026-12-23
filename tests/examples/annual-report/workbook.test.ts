import { describe, expect, test } from 'vitest'
import { company, at } from '../../../examples/annual-report/src/workbook/company.model'
import { parseReference } from '../../../examples/annual-report/src/formula/references'
import { moveFormula } from '../../../examples/annual-report/src/formula/tokens'
import { CellError, type Value } from '../../../examples/annual-report/src/formula/values'
import { createWorkbook, type Workbook } from '../../../examples/annual-report/src/workbook/workbook.store'

/** A sheet from rows of text, and short ways to read and to type. */
function sheetOf(...rows: string[][]) {
  const plan = (name: string, cells: string[][]) => ({
    name,
    columns: 8,
    rows: cells.map((row) => ({ cells: row, format: 'decimal' as const, style: 'plain' as const })),
  })
  const book = createWorkbook([plan('Main', rows), plan('Other one', [['7']])])
  return { book, ...tools(book, 'Main') }
}

function tools(book: Workbook, sheet: string) {
  const cell = (name: string) => book.cell(sheet, parseReference(name)!)
  const show = (value: Value) => (value instanceof CellError ? value.code : value)
  return {
    get: (name: string) => show(cell(name).value.get()),
    why: (name: string) => (cell(name).value.get() as CellError).message,
    type: (name: string, raw: string) => book.edit([{ cell: cell(name), raw }]),
  }
}

const result = (formula: string) => sheetOf(['1', '2', '', 'text'], ['3', '4'], [`=${formula}`]).get('A3')

describe('formulas', () => {
  test.for<[string, Value]>([
    ['1+2*3', 7],
    ['(1+2)*3', 9],
    ['10-3-2', 5],
    ['2^3^2', 64],
    ['-2^2', 4],
    ['50%*8', 4],
    ['.5+1e2', 100.5],
    ['"a "&"""b"""', 'a "b"'],
    ['A1+B2', 5],
    ['$A$1+a2', 4],
    ['C1+1', 1],
    ['SUM(A1:B2)', 10],
    ['sum(B2:A1, 5; A1)', 16],
    ['AVERAGE(A1:D1)', 1.5],
    ['MIN(A1:B2)*MAX(A1:B2)', 4],
    ['COUNT(A1:D2)', 4],
    ['COUNTA(A1:D2)', 5],
    ['IF(A1<B1,"less","more")', 'less'],
    ['IF(A1=1, 5, 1/0)', 5],
    ['IFERROR(1/0, 9)', 9],
    ['ROUND(-2.345, 2)', -2.35],
    ['ROUND(-PMT(0.05/12, 60, 1000), 2)', 18.87],
    ['MOD(-3, 5)', 2],
    ['SUMPRODUCT(A1:B1, A2:B2)', 11],
    ['AND(A1=1, NOT(B1=1))', true],
    ["'Other one'!A1*2", 14],
    ['d1="TEXT"', true],
  ])('%s', ([formula, expected]) => {
    expect(result(formula)).toEqual(expected)
  })

  test.for([
    ['1/0', '#DIV/0!'],
    ['A1/C1', '#DIV/0!'],
    ['1+D1', '#VALUE!'],
    ['A1:B2', '#VALUE!'],
    ['NOPE(1)', '#NAME?'],
    ['constructor(1)', '#NAME?'],
    ['profit', '#NAME?'],
    ['Nowhere!A1', '#REF!'],
    ['1+', '#ERROR!'],
    ['(1', '#ERROR!'],
    ['1 2', '#ERROR!'],
    ['1 ? 2', '#ERROR!'],
    ['ROUND()', '#VALUE!'],
  ] as const)('%s is %s', ([formula, code]) => {
    expect(result(formula)).toBe(code)
  })

  test('errors say what is wrong, and travel to the cells that use them', () => {
    const { get, why } = sheetOf(['=B1+1', '=1/C1', '0'], ['=1+'])
    expect([get('A1'), why('A1')]).toEqual(['#DIV/0!', 'This divides by zero, or by an empty cell.'])
    expect(why('A2')).toBe('Expected a value, but the formula ends.')
  })

  test('typed numbers can have separators and percent', () => {
    const { get } = sheetOf(['1,250.5', '12%', '-.5', 'true', '1,2', ' 7 '])
    expect(['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].map(get)).toEqual([1250.5, 0.12, -0.5, true, '1,2', 7])
  })

  test('copying moves what is not fixed', () => {
    expect(moveFormula('=A1+$A1*A$1/$A$1&"A1"', 1, 2)).toBe('=B3+$A3*B$1/$A$1&"A1"')
    expect(moveFormula("=SUM(Sales!B2:C2)*'Other one'!A1", 0, 1)).toBe("=SUM(Sales!B3:C3)*'Other one'!A2")
    expect(moveFormula('=A1', -1, 0)).toBe('=#REF!')
    expect(moveFormula('A1', 1, 1)).toBe('A1')
  })
})

describe('the workbook', () => {
  test('calculates only what depends on the change', () => {
    const { book, get, type } = sheetOf(['1', '=A1*2', '=B1+1'], ['5', '=A2*2'])
    expect([get('C1'), get('B2')]).toEqual([3, 10])
    type('A1', '4')
    // Nothing shows them, so they wait until someone asks.
    expect(book.lastWork.get()!.cells).toBe(0)
    expect([get('C1'), get('B2')]).toEqual([9, 10])
  })

  test('finds circles, also one that closes later, and recovers from them', () => {
    const { get, type, why } = sheetOf(['=B1', '5', '=A1+1'], ['=SUM(A1:A2)'])
    expect(get('C1')).toBe(6)
    type('B1', '=C1')
    expect(['A1', 'B1', 'C1'].map(get)).toEqual(['#CYCLE!', '#CYCLE!', '#CYCLE!'])
    expect(why('A1')).toContain('its own result')
    type('A2', '=A2')
    expect(get('A2')).toBe('#CYCLE!')
    type('C1', '3')
    expect(['A1', 'B1', 'C1', 'A2'].map(get)).toEqual([3, 3, 3, '#CYCLE!'])
    type('A2', '=IFERROR(A2, 1)')
    expect(get('A2')).toBe('#CYCLE!')
    type('A2', '1')
    expect(get('A2')).toBe(1)
  })

  test('undoes and repeats', () => {
    const { book, get, type } = sheetOf(['1', '=A1+1'])
    type('A1', '2')
    type('A1', '3')
    book.undo()
    expect([get('B1'), book.canUndo.get(), book.canRedo.get()]).toEqual([3, true, true])
    book.undo()
    book.undo()
    expect(get('B1')).toBe(2)
    book.redo()
    expect(get('B1')).toBe(3)
    type('A1', '9')
    expect(book.canRedo.get()).toBe(false)
  })
})

describe('the books of the company', () => {
  const book = createWorkbook(company.sheets)
  const all = company.sheets.flatMap((sheet) =>
    sheet.rows.flatMap((row, r) => row.cells.map((_, c) => book.cell(sheet.name, { column: c, row: r }))),
  )

  test('have no errors', () => {
    const broken = all.filter((cell) => cell.value.get() instanceof CellError)
    expect(broken.map(({ sheet, address }) => [sheet, address])).toEqual([])
    expect(all.filter((cell) => cell.raw.get().startsWith('=')).length).toBeGreaterThan(700)
  })

  test('add up', () => {
    const number = (sheet: string, column: number, row: number) => {
      const place = at(sheet, column, row)
      return book.number(place.sheet, place.address)
    }
    // The year in months, against the year from its totals.
    const profit = number('Sales', 13, 13) - number('Costs', 13, 8) - number('Costs', 13, 16)
    expect(number('Result', 13, 7)).toBeCloseTo(profit)
    const beforeTax = profit - number('Loan', 5, 19)
    expect(number('Result', 13, 10)).toBeCloseTo(beforeTax * 0.75)
    expect([1, 2, 3, 4].reduce((sum, quarter) => sum + number('Result', quarter, 21), 0)).toBeCloseTo(number('Result', 13, 10))
    // The loan is paid back in the last month.
    expect(number('Loan', 4, 67)).toBeCloseTo(0)
  })
})
