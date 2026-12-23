import { component, computed, css, each } from 'dawnwing'
import { shortMoney } from '../format'

export interface Step {
  name: string
  amount: number
  /** A sum of what came before, and not something that is added or taken away. */
  isSum?: boolean
}

const styles = css`
  :scope {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
  }
  li {
    display: grid;
    grid-template-columns: 8.75rem 1fr;
    align-items: center;
    height: 30px;
  }
  .sum {
    font-weight: 650;
  }
  .track {
    position: relative;
    height: 18px;
    margin-right: 4.5rem;
  }
  .bar {
    position: absolute;
    inset-block: 0;
    min-width: 2px;
    border-radius: 0 4px 4px 0;
    background: #a9b4bd;
  }
  .bar.less {
    border-radius: 4px 0 0 4px;
  }
  .bar.sum {
    background: #257de0;
  }
  .bar.loss {
    background: #ec4647;
  }
  .amount {
    position: absolute;
    padding-left: 0.4rem;
    line-height: 18px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
`

/** How one sum becomes another, one step at a time. */
export const StepsChart = component<{ steps: Step[] }>(({ steps }) => {
  const placed = computed(() => {
    let sum = 0
    const all = steps.get().map((step) => {
      const from = step.isSum ? 0 : sum
      const to = step.isSum ? step.amount : sum + step.amount
      sum = to
      return { ...step, low: Math.min(from, to), high: Math.max(from, to) }
    })
    const low = Math.min(0, ...all.map((it) => it.low))
    const size = Math.max(...all.map((it) => it.high)) - low || 1
    return all.map((it) => ({ ...it, left: (it.low - low) / size, right: (it.high - low) / size }))
  })
  const rows = each(() => placed.get(), (step) => step.name)
  const percent = (part: number) => `${(part * 100).toFixed(2)}%`

  return (
    <ul class={styles}>
      <rows.items>
        {(step) => (
          <li class={step.get().isSum ? 'sum' : null}>
            <span>{step.get().name}</span>
            <div class="track">
              <div
                class="bar"
                classList={{ sum: step.get().isSum, loss: step.get().isSum && step.get().amount < 0, less: step.get().amount < 0 }}
                style={{ left: percent(step.get().left), width: percent(step.get().right - step.get().left) }}
              />
              <span class="amount" style={{ left: percent(step.get().right) }}>
                {shortMoney(step.get().amount)}
              </span>
            </div>
          </li>
        )}
      </rows.items>
    </ul>
  )
})
