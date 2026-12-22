import { effect } from '../lifetime/effect'
import { onCleanup } from '../lifetime/scope'
import { view, type View } from '../render/view'
import { computed, signal, untracked } from '../signals/signals'
import { shownIf } from './presence'

export interface Resource<T> {
  /** Shown while loading for the first time. */
  loading: View<true>
  /** Shown while loading again, when there is already data. */
  refreshing: View<true>
  /** Shown once there is data. Old data stays until new data arrives. */
  data: View<T>
  /** Shown when the latest load failed. */
  error: View<Error>
  /** The latest data, to use outside of templates or as input for another source. */
  latest(): T | undefined
  /** Loads again with the same input. */
  refetch(): void
}

interface Loaded<T> {
  value: T
}

/**
 * Data that arrives later. Loads again when what `input` returns changes, and cancels the load
 * before it. While `input` returns undefined there is nothing to load, and nothing shows.
 *
 * ```tsx
 * const orders = resource(() => user.get()?.id, (id, { signal }) => fetchOrders(id, { signal }))
 *
 * <orders.loading><Spinner /></orders.loading>
 * <orders.data>{(orders) => <OrderList orders={orders} />}</orders.data>
 * <orders.error>{(error) => <p>{error.get().message}</p>}</orders.error>
 * ```
 */
export function resource<Input, T>(
  input: () => Input | undefined,
  load: (input: Input, options: { signal: AbortSignal }) => Promise<T>,
): Resource<T> {
  // Wrapped in an object, so that undefined can be data too.
  const loaded = signal<Loaded<T> | undefined>(undefined)
  const failure = signal<Error | undefined>(undefined)
  const isBusy = signal(false)
  const refetches = signal(0)

  async function run(value: Input, signal: AbortSignal): Promise<void> {
    isBusy.set(true)
    try {
      const result = await load(value, { signal })
      if (signal.aborted) return
      loaded.set({ value: result })
      failure.set(undefined)
    } catch (error) {
      if (signal.aborted) return
      failure.set(error instanceof Error ? error : new Error(String(error)))
    }
    isBusy.set(false)
  }

  const current = computed(input)
  effect(() => {
    const value = current.get()
    refetches.get()
    if (value === undefined) {
      loaded.set(undefined)
      failure.set(undefined)
      isBusy.set(false)
      return
    }
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    // Only `input` decides when to load again, not what `load` happens to read.
    untracked(() => void run(value, controller.signal))
  })

  return {
    loading: view(() => shownIf(isBusy.get() && !loaded.get())),
    refreshing: view(() => shownIf(isBusy.get() && loaded.get() !== undefined)),
    data: view(() => {
      const data = loaded.get()
      return data ? [data.value] : []
    }),
    error: view(() => {
      const error = failure.get()
      return error && !isBusy.get() ? [error] : []
    }),
    latest: () => loaded.get()?.value,
    refetch: () => refetches.set(untracked(() => refetches.get()) + 1),
  }
}
