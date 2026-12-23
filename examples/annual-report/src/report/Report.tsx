import { component, computed, css, each, inject, when, type Renderable } from 'dawnwing'
import { at, company, LAST_YEAR_COLUMN, monthsOf, placeName, TOTAL_COLUMN, type Place } from '../company'
import { DeskContext } from '../desk'
import { sayMoney, sayShare, shortMoney } from '../format'
import { addressesIn, addressName } from '../formula/references'
import { CellError } from '../formula/values'
import { WorkbookContext } from '../workbook'
import { MonthChart, type Series } from './MonthChart'
import { StepsChart, type Step } from './StepsChart'
import { WhatIf } from './WhatIf'

const styles = css`
  :scope {
    display: grid;
    align-content: start;
    gap: 2rem;
    padding: 2rem clamp(1rem, 3vw, 2.25rem) 3rem;
    background: white;
    color: #191919;
  }
  h1 {
    margin: 0 0 0.75rem;
    font-size: clamp(1.5rem, 2.4vw, 2.125rem);
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }
  .lead {
    max-width: 62ch;
    margin: 0;
    line-height: 1.55;
    color: #444;
  }
  .problem {
    padding: 1rem 1.25rem;
    border-left: 4px solid #dc3c3d;
    background: #fdf1f1;
    line-height: 1.5;
  }
  .problem p {
    margin: 0 0 0.75rem;
  }
  .problem button {
    border: 1px solid #c2c2c2;
    border-radius: 6px;
    padding: 0.45rem 0.9rem;
    background: white;
    font: inherit;
    cursor: pointer;
  }
  .what-if {
    padding: 1rem 1.25rem 1.1rem;
    border-radius: 8px;
    background: #eef4fb;
  }
  .figures {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
    gap: 1rem;
    margin: 0;
  }
  .figures dt {
    font-size: 0.8125rem;
    color: #666;
  }
  .figures dd {
    margin: 0.15rem 0 0;
    font-size: 1.5rem;
    font-weight: 650;
    letter-spacing: -0.01em;
  }
  .figures small {
    display: block;
    margin-top: 0.15rem;
    font-size: 0.75rem;
    font-weight: 400;
    letter-spacing: 0;
    color: #666;
  }
`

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

const chartStyles = css`
  :scope {
    margin: 0;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.75rem;
    margin-bottom: 0.75rem;
  }
  h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 650;
  }
  header span {
    font-size: 0.8125rem;
    color: #666;
  }
  button {
    margin-left: auto;
    border: 0;
    padding: 0.2rem 0;
    background: none;
    color: #1b64be;
    font: inherit;
    font-size: 0.8125rem;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid #257de0;
    outline-offset: 2px;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0 0 0.75rem;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
    color: #666;
  }
  li::before {
    content: '';
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 0.4rem;
    border-radius: 2px;
    background: var(--color);
  }
`

/** Around each chart: what it shows, its colors, and a way to the cells behind it. */
const Chart = component<{ title: string; unit: string; place: Place; legend?: Series[]; children: Renderable }>(
  ({ title, unit, place, legend, children }) => {
    const desk = inject(DeskContext)
    const hasLegend = when(() => legend.get())
    const keys = each(() => legend.get() ?? [], (series) => series.name)
    return (
      <section class={chartStyles}>
        <header>
          <h2>{title.get()}</h2>
          <span>{unit.get()}</span>
          <button type="button" onClick={() => desk.show(place.get())} title={placeName(place.get())}>
            Show the cells
          </button>
        </header>
        <hasLegend.yes>
          <ul>
            <keys.items>{(series) => <li style={{ '--color': series.get().color }}>{series.get().name}</li>}</keys.items>
          </ul>
        </hasLegend.yes>
        {children}
      </section>
    )
  },
)
