import { component, computed, each } from 'dawnwing'
import { shortMoney } from '../workbook/format'
import styles from './StepsChart.css?scoped'

export interface Step {
  name: string
  amount: number
  /** A sum of what came before, and not something that is added or taken away. */
  isSum?: boolean
}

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
