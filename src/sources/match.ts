import { view, type View } from '../render/view'
import { shownIf } from './presence'

/**
 * One view per case, of which at most one is shown.
 *
 * ```tsx
 * const tab = match(() => current.get(), 'info', 'reviews')
 *
 * <tab.info><Info /></tab.info>
 * <tab.reviews><Reviews /></tab.reviews>
 * ```
 */
export function match<Value extends string, Case extends Value>(
  read: () => Value,
  ...cases: Case[]
): Record<Case, View<true>> {
  const views = cases.map((name) => [name, view(() => shownIf(read() === name))] as const)
  return Object.fromEntries(views) as Record<Case, View<true>>
}
