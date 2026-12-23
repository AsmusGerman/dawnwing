import { isSignal, Readable, type ReadonlySignal } from '../signals/signals'
import { childrenOf } from '../render/children'

/** `children` and event props (`onAdd`) are passed as they are. Everything else is a signal. */
export type IsPassedAsIs<Name> = Name extends 'children'
  ? true
  : Name extends `on${infer Letter}${string}`
    ? Letter extends Lowercase<Letter>
      ? false
      : true
    : false

/** What a component receives: read-only signals that are safe to destructure. */
export type Props<P> = {
  readonly [Name in keyof P]-?: IsPassedAsIs<Name> extends true ? P[Name] : ReadonlySignal<P[Name]>
}

/** What you write in JSX: plain values, or signals of them. */
export type PropsInput<P> = {
  [Name in keyof P]: IsPassedAsIs<Name> extends true ? P[Name] : P[Name] | ReadonlySignal<P[Name]>
}

function isPassedAsIs(name: string): boolean {
  return name === 'children' || isEventProp(name)
}

/** `onAdd` is an event, `online` is not. */
export function isEventProp(name: string): boolean {
  if (!name.startsWith('on')) return false
  const letter = name.charAt(2)
  return letter !== letter.toLowerCase()
}

type Input = Record<string, unknown>

/** Reads the parent's expression each time, so it is always current and costs no graph node. */
class Prop extends Readable<unknown> {
  constructor(
    private readonly input: Input,
    private readonly name: string,
  ) {
    super()
  }

  get(): unknown {
    const value = this.input[this.name]
    return isSignal(value) ? value.get() : value
  }
}

interface PropsTarget {
  input: Input
  props?: Map<PropertyKey, unknown>
}

/** Props are made on first use, so a component can also read an optional one that was not passed. */
const handler: ProxyHandler<PropsTarget> = {
  get(target, name) {
    if (typeof name === 'symbol') return undefined
    const { input } = target
    const props = target.props ??= new Map()
    if (!props.has(name)) props.set(name, createProp(input, name))
    return props.get(name)
  },
  has: ({ input }, name) => name in input,
  // These two make `{...props}` work, to hand all props over to another component or element.
  ownKeys: ({ input }) => Reflect.ownKeys(input),
  getOwnPropertyDescriptor(target, name) {
    if (!(name in target.input)) return undefined
    return { enumerable: true, configurable: true, get: () => handler.get!(target, name, undefined) }
  },
}

function createProp(input: Input, name: string): unknown {
  if (name === 'children') return childrenOf(input)
  return isPassedAsIs(name) ? input[name] : new Prop(input, name)
}

/** The plain values behind `Props`, as an element's attributes expect them. */
type Forwarded<P> = { [Name in keyof P]: P[Name] extends ReadonlySignal<infer Value> ? Value : P[Name] }

/**
 * Hands props over to an element: `<button {...forwardProps(rest)} />`. They stay current.
 * To another component you can pass them directly: `<Button {...props} />`.
 */
export function forwardProps<P extends object>(props: P): Forwarded<P> {
  // Spreading reads the signals. This function only tells TypeScript so.
  return props as Forwarded<P>
}

export function createProps<P>(input: PropsInput<P>): Props<P> {
  const target: PropsTarget = { input: input as Input }
  return new Proxy(target, handler as ProxyHandler<object>) as Props<P>
}
