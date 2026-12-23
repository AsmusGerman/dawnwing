import { addressName, columnName, type Address, type Area } from '../formula/references'
import type { Format, RowPlan, RowStyle, SheetPlan } from './workbook.model'

/**
 * The books of Tidewater Bicycles, a company that does not exist. Amounts are in thousands of euros.
 *
 * Only the numbers that a person would know are typed: prices, units sold, salaries. All others are
 * formulas, and many of them use cells of another sheet.
 */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FIRST_MONTH = 1
const TOTAL = FIRST_MONTH + 12
const CHANGE = TOTAL + 2
const monthColumns = MONTHS.map((_, index) => columnName(FIRST_MONTH + index))

const row = (style: RowStyle, format: Format, ...cells: (string | number)[]): RowPlan => ({
  style,
  format,
  cells: cells.map(String),
})
const heading = (text: string) => row('group', 'text', text)
const empty = () => row('plain', 'text')

/** A row with one cell per month, its sum, last year, and the change since then. */
function yearRow(
  number: number,
  label: string,
  month: (column: string, index: number) => string | number,
  lastYear: string | number,
  { format = 'decimal', style = 'plain' }: { format?: Format; style?: RowStyle } = {},
): RowPlan {
  const change = `=IFERROR((N${number}-O${number})/ABS(O${number}),"")`
  const cells = [label, ...monthColumns.map(month), `=SUM(B${number}:M${number})`, lastYear, change]
  return { ...row(style, format, ...cells), formats: { [CHANGE]: 'percent' } }
}

const months = (title: string) => row('months', 'text', title, ...MONTHS, '2026', '2025', 'Change')

const PRODUCTS = [
  { name: 'City bikes', price: 2450, cost: 1390, units: [96, 118, 203, 281, 334, 352, 318, 287, 241, 166, 128, 189], last: 2381 },
  { name: 'Cargo bikes', price: 4900, cost: 3010, units: [31, 38, 61, 84, 102, 108, 97, 94, 88, 61, 47, 58], last: 612 },
  { name: "Children's bikes", price: 480, cost: 265, units: [44, 52, 128, 176, 214, 198, 121, 134, 142, 96, 214, 462], last: 1893 },
]
const SERVICE = [21, 24, 47, 58, 63, 66, 59, 61, 57, 44, 32, 26]

const ASSUMPTIONS: SheetPlan = {
  name: 'Assumptions',
  columns: 5,
  rows: [
    row('title', 'text', 'What the year is built on'),
    row('plain', 'text', 'Change a blue number, and everything that uses it follows.'),
    row('months', 'text', 'What if', 'Value', 'Explanation'),
    row('plain', 'percent', 'Change in prices', '0%', 'On top of the prices below'),
    row('plain', 'percent', 'Change in cost of parts', '0%', 'Frames, motors, batteries'),
    row('plain', 'percent', 'Change in bikes sold', '0%', 'All products'),
    empty(),
    row('months', 'text', 'Products', 'Price in €', 'Parts in €', 'Margin per bike', 'Margin in %'),
    ...PRODUCTS.map(({ name, price, cost }, index) => {
      const n = 9 + index
      const margin = `=B${n}*(1+$B$4)-C${n}*(1+$B$5)`
      const share = `=D${n}/(B${n}*(1+$B$4))`
      return { ...row('plain', 'whole', name, price, cost, margin, share), formats: { 4: 'percent' as const } }
    }),
    empty(),
    row('months', 'text', 'People', 'Number', 'Salary a year'),
    row('plain', 'whole', 'Workshop', 28, 41500),
    row('plain', 'whole', 'Shops and service', 17, 36800),
    row('plain', 'whole', 'Office', 10, 54200),
    row('plain', 'percent', 'Employer contributions', '21%'),
    empty(),
    row('months', 'text', 'Everything else', 'Value', 'Explanation'),
    row('plain', 'decimal', 'Rent a month', 62.5, 'Workshop and four shops'),
    row('plain', 'percent', 'Delivery', '3.2%', 'Of the sales of bikes'),
    row('plain', 'percent', 'Warranty', '1.4%', 'Of the sales of bikes'),
    row('plain', 'percent', 'Marketing', '4.5%', 'Of all sales'),
    row('plain', 'decimal', 'Wear of machines a month', 28),
    row('plain', 'percent', 'Tax on profit', '25%'),
  ],
}

const SALES: SheetPlan = {
  name: 'Sales',
  columns: 16,
  rows: [
    row('title', 'text', 'Sales'),
    months('Bikes sold as planned'),
    ...PRODUCTS.map(({ name, units, last }, index) =>
      yearRow(3 + index, name, (_, month) => units[month]!, last, { format: 'whole' }),
    ),
    yearRow(6, 'All bikes', (c) => `=SUM(${c}3:${c}5)`, '=SUM(O3:O5)', { format: 'whole', style: 'total' }),
    empty(),
    months('Sales in thousands of €'),
    ...PRODUCTS.map(({ name }, index) =>
      yearRow(
        9 + index,
        name,
        (c) => `=${c}${3 + index}*(1+Assumptions!$B$6)*Assumptions!$B$${9 + index}*(1+Assumptions!$B$4)/1000`,
        [5595.4, 2876.4, 870.8][index]!,
      ),
    ),
    yearRow(12, 'Service', (_, month) => SERVICE[month]!, 497),
    yearRow(13, 'All sales', (c) => `=SUM(${c}9:${c}12)`, '=SUM(O9:O12)', { style: 'total' }),
  ],
}

const COSTS: SheetPlan = {
  name: 'Costs',
  columns: 16,
  rows: [
    row('title', 'text', 'Costs'),
    months('In thousands of €'),
    ...PRODUCTS.map(({ name }, index) =>
      yearRow(
        3 + index,
        `Parts for ${name.toLowerCase()}`,
        (c) => `=Sales!${c}${3 + index}*(1+Assumptions!$B$6)*Assumptions!$C$${9 + index}*(1+Assumptions!$B$5)/1000`,
        [3190.5, 1787, 484.6][index]!,
      ),
    ),
    yearRow(6, 'Delivery', (c) => `=SUM(Sales!${c}9:${c}11)*Assumptions!$B$21`, 308.1),
    yearRow(7, 'Warranty', (c) => `=SUM(Sales!${c}9:${c}11)*Assumptions!$B$22`, 140.1),
    yearRow(8, 'Direct costs', (c) => `=SUM(${c}3:${c}7)`, '=SUM(O3:O7)', { style: 'total' }),
    empty(),
    ...['Workshop', 'Shops and service', 'Office'].map((team, index) =>
      yearRow(
        10 + index,
        `Salaries: ${team.toLowerCase()}`,
        () => `=Assumptions!$B$${14 + index}*Assumptions!$C$${14 + index}/12*(1+Assumptions!$B$17)/1000`,
        [1190.4, 655.2, 590.1][index]!,
      ),
    ),
    yearRow(13, 'Rent', () => '=Assumptions!$B$20', 690),
    yearRow(14, 'Marketing', (c) => `=Sales!${c}13*Assumptions!$B$23`, 442.8),
    yearRow(15, 'Wear of machines', () => '=Assumptions!$B$24', 318),
    yearRow(16, 'Fixed costs', (c) => `=SUM(${c}10:${c}15)`, '=SUM(O10:O15)', { style: 'total' }),
  ],
}

const LOAN_MONTHS = 60
const LOAN: SheetPlan = {
  name: 'Loan',
  columns: 6,
  rows: [
    row('title', 'text', 'The loan for the new workshop'),
    row('plain', 'decimal', 'Borrowed in January 2026', 1800),
    row('plain', 'percent', 'Interest a year', '4.6%'),
    row('plain', 'whole', 'Months to pay back', LOAN_MONTHS),
    row('total', 'decimal', 'Payment a month', '=-PMT(B3/12,B4,B2)'),
    empty(),
    row('months', 'text', 'Month', 'At the start', 'Interest', 'Paid back', 'At the end', 'Interest so far'),
    ...Array.from({ length: LOAN_MONTHS }, (_, index) => {
      const n = 8 + index
      const start = index === 0 ? '=B2' : `=E${n - 1}`
      return row(
        'plain',
        'decimal',
        `${MONTHS[index % 12]} ${2026 + Math.floor(index / 12)}`,
        start,
        `=B${n}*$B$3/12`,
        `=MIN(B${n},$B$5-C${n})`,
        `=B${n}-D${n}`,
        index === 0 ? `=C${n}` : `=F${n - 1}+C${n}`,
      )
    }),
  ],
}

const RESULT: SheetPlan = {
  name: 'Result',
  columns: 16,
  rows: [
    row('title', 'text', 'The result of 2026'),
    months('In thousands of €'),
    yearRow(3, 'Sales', (c) => `=Sales!${c}13`, '=Sales!O13'),
    yearRow(4, 'Direct costs', (c) => `=-Costs!${c}8`, '=-Costs!O8'),
    yearRow(5, 'Gross profit', (c) => `=${c}3+${c}4`, '=O3+O4', { style: 'total' }),
    yearRow(6, 'Fixed costs', (c) => `=-Costs!${c}16`, '=-Costs!O16'),
    yearRow(7, 'Operating profit', (c) => `=${c}5+${c}6`, '=O5+O6', { style: 'total' }),
    yearRow(8, 'Interest', (_, index) => `=-Loan!$C$${8 + index}`, -12.4),
    yearRow(9, 'Tax', (c) => `=-MAX(0,SUM($B7:${c}8))*Assumptions!$B$25${c === 'B' ? '' : `-SUM($B9:${previous(c)}9)`}`, '=-MAX(0,O7+O8)*0.25'),
    yearRow(10, 'Net profit', (c) => `=SUM(${c}7:${c}9)`, '=SUM(O7:O9)', { style: 'total' }),
    empty(),
    heading('Out of every € of sales'),
    shareRow(13, 'Gross profit', 5),
    shareRow(14, 'Operating profit', 7),
    shareRow(15, 'Net profit', 10),
    empty(),
    row('months', 'text', 'Quarters', 'Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'),
    ...[
      ['Sales', 3],
      ['Gross profit', 5],
      ['Operating profit', 7],
      ['Net profit', 10],
    ].map(([label, from]) =>
      row('plain', 'decimal', label!, ...['B:D', 'E:G', 'H:J', 'K:M'].map((quarter) => `=SUM(${quarter.split(':').map((c) => c + from).join(':')})`)),
    ),
  ],
}

function previous(column: string): string {
  return String.fromCharCode(column.charCodeAt(0) - 1)
}

function shareRow(number: number, label: string, of: number): RowPlan {
  const share = (c: string) => `=IFERROR(${c}${of}/${c}3,0)`
  return row('plain', 'percent', label, ...monthColumns.map(share), share('N'), share('O'), `=N${number}-O${number}`)
}

export const company = {
  name: 'Tidewater Bicycles',
  year: 2026,
  sheets: [RESULT, SALES, COSTS, LOAN, ASSUMPTIONS],
}

/** Where the report finds its numbers. */
export interface Place {
  sheet: string
  area: Area
}

export const TOTAL_COLUMN = TOTAL
export const LAST_YEAR_COLUMN = TOTAL + 1

export const at = (sheet: string, column: number, row: number): { sheet: string; address: Address } => ({
  sheet,
  address: { column, row: row - 1 },
})

export const monthsOf = (sheet: string, row: number, lastRow = row): Place => ({
  sheet,
  area: { from: { column: FIRST_MONTH, row: row - 1 }, to: { column: TOTAL - 1, row: lastRow - 1 } },
})

export function placeName({ sheet, area }: Place): string {
  return `${sheet}, ${addressName(area.from)} to ${addressName(area.to)}`
}
