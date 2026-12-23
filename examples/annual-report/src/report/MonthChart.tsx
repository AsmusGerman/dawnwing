import { component, computed, css, each, signal, when } from 'dawnwing'
import { MONTHS } from '../company'
import { shortMoney } from '../format'
import { barPath, elementWidth, ticksFor } from './measure'

export interface Series {
  name: string
  color: string
  /** One number per month. */
  values: number[]
}

const styles = css`
  :scope {
    position: relative;
  }
  svg {
    display: block;
    width: 100%;
    outline: none;
    overflow: visible;
  }
  svg:focus-visible {
    outline: 2px solid #257de0;
    outline-offset: 4px;
  }
  text {
    fill: #666;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .note {
    fill: #191919;
    font-weight: 600;
  }
  .line {
    stroke: #e7e7e7;
  }
  .base {
    stroke: #c2c2c2;
  }
  .band {
    fill: transparent;
  }
  .band.on {
    fill: rgb(37 125 224 / 9%);
  }
  .tip {
    position: absolute;
    z-index: 5;
    top: 0;
    min-width: 9.5rem;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
    background: white;
    box-shadow: 0 0 0 1px rgb(11 11 11 / 10%), 0 6px 18px rgb(11 11 11 / 14%);
    font-size: 0.75rem;
    pointer-events: none;
  }
  .tip p {
    margin: 0 0 0.25rem;
    color: #666;
  }
  .tip div {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .tip i {
    width: 10px;
    height: 3px;
    border-radius: 2px;
    background: var(--color);
  }
  .tip b {
    margin-left: auto;
    padding-left: 0.75rem;
    font-variant-numeric: tabular-nums;
  }
`

const HEIGHT = 208
const TOP = 16
const BOTTOM = 22
const LEFT = 46

/** Columns per month. More than one series is stacked. Numbers below zero go down, in their own color. */
export const MonthChart = component<{ label: string; series: Series[]; negativeColor?: string }>(
  ({ label, series, negativeColor }) => {
    const width = elementWidth(480)
    const chosen = signal<number | undefined>(undefined)

    const totals = computed(() => MONTHS.map((_, month) => series.get().reduce((sum, it) => sum + it.values[month]!, 0)))
    const ticks = computed(() => ticksFor(Math.min(0, ...totals.get()), Math.max(0, ...totals.get())))
    const band = () => (width.get() - LEFT) / MONTHS.length
    const barWidth = () => Math.min(24, band() - 6)
    const centerOf = (month: number) => LEFT + band() * (month + 0.5)

    function yOf(value: number): number {
      const [low, high] = [ticks.get()[0]!, ticks.get().at(-1)!]
      return TOP + ((high - value) / (high - low)) * (HEIGHT - TOP - BOTTOM)
    }

    /** One bar per series, each on top of the one before, with a gap of 2 pixels. */
    function stackOf(month: number): { name: string; path: string; color: string }[] {
      let sum = 0
      const all = series.get()
      return all.map(({ name, values, color }, index) => {
        const value = values[month]!
        const from = yOf(sum)
        sum += value
        const to = yOf(sum)
        const x = centerOf(month) - barWidth() / 2
        const isEnd = index === all.length - 1
        const path = isEnd ? barPath(x, from, to, barWidth()) : `M${x} ${from}V${to + 2}H${x + barWidth()}V${from}Z`
        const isTooSmall = !isEnd && from - to <= 2
        return { name, path: isTooSmall ? '' : path, color: value < 0 ? (negativeColor.get() ?? color) : color }
      })
    }

    const lines = each(() => ticks.get(), (tick) => tick)
    const tip = when(() => {
      const month = chosen.get()
      return month === undefined ? undefined : { month }
    })
    const best = computed(() => totals.get().indexOf(Math.max(...totals.get())))
    const keys = each(() => series.get(), (it) => it.name)
    const total = when(() => series.get().length > 1)

    function onKeyDown(event: KeyboardEvent): void {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (event.key === 'Escape') chosen.set(undefined)
      if (!step) return
      event.preventDefault()
      chosen.set(Math.min(11, Math.max(0, (chosen.get() ?? (step > 0 ? -1 : 12)) + step)))
    }

    return (
      <div class={styles} ref={width.of}>
        <svg
          viewBox={`0 0 ${width.get()} ${HEIGHT}`}
          height={HEIGHT}
          role="img"
          tabindex="0"
          aria-label={`${label.get()}. Use the arrow keys to read each month.`}
          onKeydown={onKeyDown}
          onBlur={() => chosen.set(undefined)}
          onMouseleave={() => chosen.set(undefined)}
        >
          <lines.items>
            {(tick) => (
              <g>
                <line class={tick.get() === 0 ? 'base' : 'line'} x1={LEFT} x2={width.get()} y1={yOf(tick.get())} y2={yOf(tick.get())} />
                <text x={LEFT - 8} y={yOf(tick.get()) + 4} text-anchor="end">
                  {tick.get().toLocaleString('en').replace('-', '−')}
                </text>
              </g>
            )}
          </lines.items>
          {MONTHS.map((name, month) => {
            const bars = each(() => stackOf(month), (bar) => bar.name)
            return (
              <g onMouseenter={() => chosen.set(month)}>
                <rect
                  class={chosen.get() === month ? 'band on' : 'band'}
                  x={LEFT + band() * month}
                  y={0}
                  width={band()}
                  height={HEIGHT}
                />
                <bars.items>{(bar) => <path d={bar.get().path} fill={bar.get().color} />}</bars.items>
                <text x={centerOf(month)} y={HEIGHT - 5} text-anchor="middle">
                  {name}
                </text>
              </g>
            )
          })}
          <text class="note" x={centerOf(best.get())} y={yOf(totals.get()[best.get()]!) - 5} text-anchor="middle">
            {shortMoney(totals.get()[best.get()]!)}
          </text>
        </svg>
        <tip.yes>
          {(at) => (
            <div
              class="tip"
              role="status"
              style={
                at.get().month < 6
                  ? { left: `${centerOf(at.get().month) + band() / 2 + 4}px` }
                  : { right: `${width.get() - centerOf(at.get().month) + band() / 2 + 4}px` }
              }
            >
              <p>{MONTHS[at.get().month]} 2026</p>
              <keys.items>
                {(it) => (
                  <div style={{ '--color': it.get().values[at.get().month]! < 0 ? (negativeColor.get() ?? it.get().color) : it.get().color }}>
                    <i />
                    {it.get().name} <b>{shortMoney(it.get().values[at.get().month]!)}</b>
                  </div>
                )}
              </keys.items>
              <total.yes>
                <div>
                  Together <b>{shortMoney(totals.get()[at.get().month]!)}</b>
                </div>
              </total.yes>
            </div>
          )}
        </tip.yes>
      </div>
    )
  },
)
