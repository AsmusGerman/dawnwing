import { computed } from '../signals/signals'
import type { Renderable } from './renderable'

export function createComponent<P>(component: (props: P) => Renderable, props: P): Renderable {
  return component(props)
}

/** The compiler uses this for conditions, so that content only changes when the answer does. */
export function memo<T>(calculate: () => T): () => T {
  const result = computed(calculate)
  return () => result.get()
}
