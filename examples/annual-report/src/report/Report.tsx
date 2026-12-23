import { component, computed, each, inject, when } from 'dawnwing'
import { at, company, LAST_YEAR_COLUMN, monthsOf, TOTAL_COLUMN, type Place } from '../workbook/company.model'
import { sayMoney, sayShare, shortMoney } from '../workbook/format'
import { addressesIn, addressName } from '../formula/references'
import { CellError } from '../formula/values'
import { WorkbookContext } from '../workbook/workbook.store'
import { Chart } from './Chart'
import { MonthChart, type Series } from './MonthChart'
import { StepsChart, type Step } from './StepsChart'
import { WhatIf } from './WhatIf'
import styles from './Report.css?scoped'

/** A year in words and charts. It has no numbers of its own: all of them come from cells. */
export const Report = component(() => {
  const book = inject(WorkbookContext)
  const result = (row: number, column = TOTAL_COLUMN) => book.number('Result', at('Result', column, row).address)
  const valuesAt = ({ sheet, area }: Place) => addressesIn(area).map((address) => book.number(sheet, address))

  /** Numbers that come from a broken cell would be wrong, so then we show none. */
  const broken = when(() => {
    for (let row = 3; row <= 10; row++) {
      const { address } = at('Result', TOTAL_COLUMN, row)
      const value = book.cell('Result', address).value.get()
      if (value instanceof CellError) return { name: `Result, ${addressName(address)}`, value }
    }
    return undefined
  })

  const growth = computed(() => result(3) / result(3, LAST_YEAR_COLUMN) - 1)
  const headline = computed(() => {
    const direction = growth.get() >= 0 ? 'grew' : 'fell'
    const operating = result(7)
    const ending = operating >= 0 ? `left a profit of ${sayMoney(operating)}` : `ended in a loss of ${sayMoney(operating)}`
    return `Sales ${direction} ${sayShare(Math.abs(growth.get()))} to ${sayMoney(result(3))}, and ${ending}.`
  })
  const strongest = computed(() => {
    const sums = products.get().map(({ name, values }) => ({ name, sum: values.reduce((a, b) => a + b, 0) }))
    return sums.reduce((best, it) => (it.sum > best.sum ? it : best))
  })
  const losingMonths = computed(() => valuesAt(monthsOf('Result', 7)).filter((value) => value < 0).length)

  const products = computed<Series[]>(() => [
    { name: 'City bikes', color: '#257de0', values: valuesAt(monthsOf('Sales', 9)) },
    { name: 'Cargo bikes', color: '#f47230', values: valuesAt(monthsOf('Sales', 10)) },
    { name: "Children's bikes", color: '#00b894', values: valuesAt(monthsOf('Sales', 11)) },
    { name: 'Service', color: '#f2a600', values: valuesAt(monthsOf('Sales', 12)) },
  ])
  const profit = computed<Series[]>(() => [
    { name: 'Operating profit', color: '#257de0', values: valuesAt(monthsOf('Result', 7)) },
  ])

  const steps = computed<Step[]>(() => {
    const cost = (...rows: number[]) => -rows.reduce((sum, row) => sum + book.number('Costs', at('Costs', TOTAL_COLUMN, row).address), 0)
    return [
      { name: 'Sales', amount: result(3), isSum: true },
      { name: 'Parts', amount: cost(3, 4, 5) },
      { name: 'Delivery, warranty', amount: cost(6, 7) },
      { name: 'Salaries', amount: cost(10, 11, 12) },
      { name: 'Rent, marketing, wear', amount: cost(13, 14, 15) },
      { name: 'Operating profit', amount: result(7), isSum: true },
      { name: 'Interest and tax', amount: result(8) + result(9) },
      { name: 'Net profit', amount: result(10), isSum: true },
    ]
  })

  const figures = each(
    () => [
      { name: 'Sales', value: shortMoney(result(3)), before: shortMoney(result(3, LAST_YEAR_COLUMN)) },
      { name: 'Gross margin', value: sayShare(result(13)), before: sayShare(result(13, LAST_YEAR_COLUMN)) },
      { name: 'Operating margin', value: sayShare(result(14)), before: sayShare(result(14, LAST_YEAR_COLUMN)) },
      { name: 'Net profit', value: shortMoney(result(10)), before: shortMoney(result(10, LAST_YEAR_COLUMN)) },
    ],
    (figure) => figure.name,
  )

  return (
    <article class={styles}>
      <broken.yes>
        {(cell) => (
          <div class="problem" role="alert">
            <p>
              The report needs {cell.get().name}, which says {cell.get().value.code}. {cell.get().value.message}
            </p>
            <button type="button" onClick={book.undo}>
              Undo the last change
            </button>
          </div>
        )}
      </broken.yes>

      <broken.no>
        <header>
          <h1>{headline.get()}</h1>
          <p class="lead">
            {company.name} in {company.year}. {strongest.get().name} brought in the most,{' '}
            {sayShare(strongest.get().sum / result(3))} of all sales. {describeLosses(losingMonths.get())}
          </p>
        </header>

        <div class="what-if">
          <WhatIf />
        </div>

        <dl class="figures">
          <figures.items>
            {(figure) => (
              <div>
                <dt>{figure.get().name}</dt>
                <dd>
                  {figure.get().value}
                  <small>{figure.get().before} in 2025</small>
                </dd>
              </div>
            )}
          </figures.items>
        </dl>

        <Chart title="Sales by product" unit="Thousands of € per month" place={monthsOf('Sales', 9, 12)} legend={products.get()}>
          <MonthChart label="Sales by product per month" series={products.get()} />
        </Chart>
        <Chart title="Operating profit" unit="Thousands of € per month" place={monthsOf('Result', 7)}>
          <MonthChart label="Operating profit per month" series={profit.get()} negativeColor="#ec4647" />
        </Chart>
        <Chart title="From sales to net profit" unit="The whole year" place={monthsOf('Costs', 3, 15)}>
          <StepsChart steps={steps.get()} />
        </Chart>
      </broken.no>
    </article>
  )
})

function describeLosses(months: number): string {
  if (months === 0) return 'Every month was profitable.'
  if (months === 12) return 'No month was profitable.'
  return months === 1 ? 'One month ended in a loss.' : `It made a loss in ${months} months.`
}
