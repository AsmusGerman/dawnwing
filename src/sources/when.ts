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
 * Chooses what to show. Alone, it asks yes or no. The content stays while the value changes from one
 * truthy value to another.
 *
 * ```tsx
 * const session = when(() => user.get())
 *
 * <session.yes>{(user) => <p>Hi {user.get().name}</p>}</session.yes>
 * <session.no><Login /></session.no>
 * ```
 *
 * A second argument says what the cases are: a list of values, an enum or a map, or the name of the
 * property that tells one kind of data from another.
 */
export function when<T>(read: () => T): When<T>
/**
 * One view per value, and `otherwise` for all others.
 *
 * ```tsx
 * const tab = when(() => current.get(), ['info', 'reviews'])
 *
 * <tab.info><Info /></tab.info>
 * <tab.reviews><Reviews /></tab.reviews>
 * ```
 */
export function when<T extends string, const Names extends readonly NoInfer<T>[]>(
  read: () => T,
  names: Names & ('otherwise' extends Names[number] ? never : unknown),
): { readonly [Name in Names[number]]: View<true> } & { readonly otherwise: View<Exclude<T, Names[number]>> }
/**
 * One view per member of an enum, or per name in a map.
 *
 * ```tsx
 * const screen = when(() => phase.get(), Phase)
 * const order = when(() => status.get(), { Busy: 'in-progress', Done: 'done' })
 *
 * <screen.Saving>Saving…</screen.Saving>
 * <order.Busy>On its way</order.Busy>
 * ```
 */
export function when<T extends string | number, const Cases extends Record<keyof Cases, NoInfer<T>>>(
  read: () => T,
  cases: Cases,
): { readonly [K in keyof Cases]: View<true> }
/**
 * One view per kind of data, which receives that kind only.
 *
 * ```tsx
 * const screen = when(() => state.get(), 'type')
 *
 * <screen.success>{(result) => <Products items={result.get().data} />}</screen.success>
 * <screen.error>{(reason) => <p>{reason.get().message}</p>}</screen.error>
 * ```
 */
export function when<K extends string, T extends Record<K, string>>(
  read: () => T,
  key: K & ('then' extends T[K] ? never : unknown),
): Branches<T, K, T[K]>
/** The same for some kinds, and `otherwise` for all others. */
export function when<K extends string, T extends Record<K, string>, const Tags extends readonly T[K][]>(
  read: () => T,
  key: K & ('then' extends T[K] ? never : 'otherwise' extends T[K] ? never : unknown),
  handled: Tags & (number extends Tags['length'] ? never : unknown),
): Branches<T, K, Tags[number]> & {
  readonly otherwise: View<Narrow<T, K, Exclude<T[K], Tags[number]>>>
}
export function when<T>(read: () => T, cases?: object | string, handled?: readonly string[]): unknown {
  const answer = computed(read)
  if (typeof cases === 'string') {
    // Union members are erased by TypeScript. Build and cache views only as JSX reads them.
    return new Proxy(Object.create(null), {
      get(cache, name) {
        if (typeof name !== 'string' || name === 'then') return
        return cache[name] ??= view(() => {
          const value = answer.get()
          const tag = (value as Record<string, string>)[cases]!
          return (handled && !handled.includes(tag) ? 'otherwise' : tag) === name ? [value] : []
        })
      },
    })
  }
  if (Array.isArray(cases)) {
    const views = cases.map((name) => [name, view(() => shownIf(answer.get() === name))])
    const otherwise = view(() => (cases.includes(answer.get()) ? [] : [answer.get()]))
    return { ...Object.fromEntries(views), otherwise }
  }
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

// Distribute over the union, including variants that share more than one tag.
type Narrow<T, K extends string, Tag> = T extends Record<K, infer Value>
  ? Value extends Tag ? T extends Record<K, Tag> ? T : T & Record<K, Value> : never
  : never

type Branches<T, K extends string, Tags extends string> = {
  readonly [Tag in Tags]: View<Narrow<T, K, Tag>>
}
