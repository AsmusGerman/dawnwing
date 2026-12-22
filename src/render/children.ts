import { untracked } from '../signals/signals'

const isLazy = Symbol('dawnwing.lazyChildren')

type AnyFunction = (...args: unknown[]) => unknown

/**
 * Reads the `children` that compiled JSX passes.
 *
 * Fixed values and functions are passed as they are. Everything else arrives as a getter that
 * creates the content each time it is read. We wrap it in a function, so the content is created
 * where it is shown: it stays reactive, and it sees what its new parent provides.
 */
export function childrenOf(props: object): unknown {
  const property = Object.getOwnPropertyDescriptor(props, 'children')
  if (!property?.get) return property?.value

  const read = () => (props as { children: unknown }).children
  const lazy: AnyFunction & { [isLazy]?: true } = (...args) => {
    const children = read()
    // A render function that was handed over from one component to another.
    if (typeof children === 'function' && args.length > 0) return untracked(() => children(...args))
    return children
  }
  lazy[isLazy] = true
  return lazy
}

export function isLazyChildren(children: unknown): boolean {
  return typeof children === 'function' && isLazy in children
}
