import type { View } from '../render/view'
import { when } from './when'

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
  const names = Object.fromEntries(cases.map(name => [name, name]))
  return when(read, names) as Record<Case, View<true>>
}
