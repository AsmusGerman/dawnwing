import { requireScope, type Scope } from './scope'

declare const valueType: unique symbol

/** A key for a value shared down the tree. `T` is the type of that value. */
export interface Context<T> {
  readonly name: string
  readonly [valueType]?: T
}

/** `name` is only used in error messages. */
export function createContext<T>(name: string): Context<T> {
  return { name }
}

/** Shares `value` with the current scope and everything created inside it. */
export function provide<T>(context: Context<T>, value: NoInfer<T>): void {
  const scope = requireScope('provide()')
  scope.provided ??= new Map()
  scope.provided.set(context, value)
}

/** Returns the value from the nearest scope that provides `context`. */
export function inject<T>(context: Context<T>): T {
  let scope: Scope | undefined = requireScope('inject()')
  for (; scope; scope = scope.parent) {
    if (scope.provided?.has(context)) return scope.provided.get(context) as T
  }
  throw new Error(
    `[dawnwing] Nothing provides the context "${context.name}". ` +
      'Call provide() with it in this component or in one that contains it.',
  )
}
