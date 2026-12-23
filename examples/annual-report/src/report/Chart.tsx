import { component, each, inject, when, type Renderable } from 'dawnwing'
import { DeskContext } from '../sheet/desk.store'
import { placeName, type Place } from '../workbook/company.model'
import type { Series } from './MonthChart'
import styles from './Chart.css?scoped'

/** Around each chart: what it shows, its colors, and a way to the cells behind it. */
export const Chart = component<{ title: string; unit: string; place: Place; legend?: Series[]; children: Renderable }>(
  ({ title, unit, place, legend, children }) => {
    const desk = inject(DeskContext)
    const hasLegend = when(() => legend.get())
    const keys = each(() => legend.get() ?? [], (series) => series.name)
    return (
      <section class={styles}>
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
