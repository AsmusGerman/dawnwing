import { view, type View } from '../render/view'
import { computed } from '../signals/signals'
import { shownIf } from './presence'

type Falsy = false | 0 | 0n | '' | null | undefined

export interface When<T> {
  /** Shown while the value is truthy. Its function receives the value, never null. */
  yes: View<Exclude<T, Falsy>>
  /** Shown while the value is falsy. */
  no: View<true>
}

/**
 * A condition. The content stays while the value changes from one truthy value to another.
 *
 * ```tsx
 * const session = when(() => user.get())
 *
 * <session.yes>{(user) => <p>Hi {user.get().name}</p>}</session.yes>
 * <session.no><Login /></session.no>
 * ```
 */
export function when<T>(read: () => T): When<T> {
  const answer = computed(read)
  return {
    yes: view(() => {
      const value = answer.get()
      return value ? [value as Exclude<T, Falsy>] : []
    }),
    no: view(() => shownIf(!answer.get())),
  }
}
