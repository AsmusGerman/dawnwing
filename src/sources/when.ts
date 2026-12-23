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
export function when<T>(read: () => T): When<T>
/** Switch on an enum or a map of case names to values. */
export function when<T extends string | number, const Cases extends Record<keyof Cases, NoInfer<T>>>(
  read: () => T,
  cases: Cases,
): { readonly [K in keyof Cases]: View<true> }
export function when<T>(read: () => T, cases?: object): When<T> | Record<string, View<true>> {
  const answer = computed(read)
  if (cases) {
    // Numeric enums include reverse mappings. Only expose the named members.
    return Object.fromEntries(Object.entries(cases)
      .filter(([name, value]) => typeof value !== 'string' || (cases as Record<string, unknown>)[value] !== +name)
      .map(([name, value]) => [name, view(() => shownIf(answer.get() === value))]))
  }
  return {
    yes: view(() => {
      const value = answer.get()
      return value ? [value as Exclude<T, Falsy>] : []
    }),
    no: view(() => shownIf(!answer.get())),
  }
}
