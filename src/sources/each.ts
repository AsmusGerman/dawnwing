import { view, type Key, type View } from '../render/view'
import { computed } from '../signals/signals'
import { shownIf } from './presence'

export interface Each<T> {
  /** One row per item. */
  items: View<T>
  /** Shown when there are no items. */
  empty: View<true>
}

/**
 * A list. `key` tells items apart, so that a row and its state follow their item.
 *
 * ```tsx
 * const tasks = each(() => list.get(), (task) => task.id)
 *
 * <tasks.items>{(task) => <li>{task.get().title}</li>}</tasks.items>
 * <tasks.empty>Nothing to do</tasks.empty>
 * ```
 */
export function each<T>(read: () => readonly T[], key: (item: T, index: number) => Key): Each<T> {
  // Read once for both views. The object is new each time, because an array can change inside.
  const list = computed(() => ({ items: read() }))
  return {
    items: view(() => list.get().items, key),
    empty: view(() => shownIf(list.get().items.length === 0)),
  }
}
