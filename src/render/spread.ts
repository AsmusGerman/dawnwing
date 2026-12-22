import { requireScope } from '../lifetime/scope'
import { isSignal } from '../signals/signals'
import { className, classList, setAttribute, setProperty, style, type ClassList, type Styles } from './attributes'
import { bind } from './binding'
import { insert } from './insert'
import type { Renderable } from './renderable'

type SpreadProps = Record<string, unknown>

/** `<div {...props}>`, where we only learn the names while running. */
export function spread(element: Element, props: SpreadProps, _isSVG = false, hasChildren = false): void {
  const scope = requireScope('An element')
  let showsChildren = hasChildren
  bind<SpreadProps>((previous) => {
    const applied: SpreadProps = {}
    for (const name of Object.keys(props)) {
      if (name === 'children') {
        // They live apart from this binding, or a change to any prop would create them again.
        if (!showsChildren) scope.run(() => insert(element, () => props.children as Renderable))
        showsChildren = true
        continue
      }
      const value = props[name]
      applied[name] = applySpread(element, name, isSignal(value) ? value.get() : value, previous[name])
    }
    for (const name of Object.keys(previous)) if (!(name in props)) applySpread(element, name, undefined, previous[name])
    return applied
  }, {})
}

function applySpread(element: Element, name: string, value: unknown, previous: unknown): unknown {
  // `class` may have undone what `classList` did.
  if (value === previous && name !== 'classList') return value
  if (name === 'class' || name === 'className') className(element, value)
  else if (name === 'classList') return classList(element, value as ClassList, previous as ClassList)
  else if (name === 'style') return style(element as HTMLElement, value as Styles, previous as Styles)
  else if (name === 'ref') {
    if (typeof value === 'function') value(element)
  } else if (/^on[A-Z]/.test(name)) listen(element, name.slice(2).toLowerCase(), value, previous)
  else if (name in element && !isReadOnly(element, name)) setProperty(element, name, value ?? '')
  else setAttribute(element, name, value)
  return value
}

function listen(element: Element, name: string, listener: unknown, previous: unknown): void {
  if (previous) element.removeEventListener(name, previous as EventListener)
  if (listener) element.addEventListener(name, listener as EventListener)
}

/** Properties such as `form` and `list` can only be set through their attribute. */
function isReadOnly(element: Element, name: string): boolean {
  for (let owner: object | null = element; owner; owner = Object.getPrototypeOf(owner)) {
    const property = Object.getOwnPropertyDescriptor(owner, name)
    if (property) return !property.set && !property.writable
  }
  return false
}

type Source = Record<PropertyKey, unknown>

/** Combines `{...a} b={c}`: later ones win. Values stay live because they are read on demand. */
export function mergeProps(...sources: (Source | (() => Source) | null | undefined)[]): Source {
  const read = () => sources.map((source) => (typeof source === 'function' ? source() : source) ?? {})
  const lastWith = (name: PropertyKey) => read().findLast((source) => name in source)

  return new Proxy({} as Source, {
    get: (_, name) => lastWith(name)?.[name],
    has: (_, name) => lastWith(name) !== undefined,
    ownKeys: () => [...new Set(read().flatMap((source) => Reflect.ownKeys(source)))],
    getOwnPropertyDescriptor: (_, name) => {
      const source = lastWith(name)
      if (!source) return undefined
      return { enumerable: true, configurable: true, get: () => lastWith(name)?.[name] }
    },
  })
}
