import { isSignal } from '../signals/signals'

/** What compiled JSX calls to change elements. Values of null, undefined and false remove. */

function isAbsent(value: unknown): value is null | undefined | false {
  return value == null || value === false
}

function toText(name: string, value: unknown): string {
  if (isSignal(value)) {
    throw new Error(`[dawnwing] The attribute "${name}" was given a signal. Read it: ${name}={value.get()}.`)
  }
  return String(value)
}

export function setAttribute(element: Element, name: string, value: unknown): void {
  // `aria-expanded={false}` means "false", not "no such state".
  const isMeaningfulFalse = value === false && name.startsWith('aria-')
  if (isAbsent(value) && !isMeaningfulFalse) element.removeAttribute(name)
  else element.setAttribute(name, toText(name, value))
}

export function setAttributeNS(element: Element, namespace: string, name: string, value: unknown): void {
  if (isAbsent(value)) element.removeAttributeNS(namespace, name.split(':').pop()!)
  else element.setAttributeNS(namespace, name, toText(name, value))
}

export function setBoolAttribute(element: Element, name: string, value: unknown): void {
  element.toggleAttribute(name, Boolean(value))
}

export function setProperty(element: Element, name: string, value: unknown): void {
  ;(element as unknown as Record<string, unknown>)[name] = value
}

export function className(element: Element, value: unknown): void {
  if (isAbsent(value)) element.removeAttribute('class')
  else if (element instanceof HTMLElement) element.className = toText('class', value)
  else element.setAttribute('class', toText('class', value))
}

export type ClassList = Record<string, unknown>

/** `{ 'is-open': open.get() }`. Returns what it applied, to compare with next time. */
export function classList(element: Element, value: ClassList | null | undefined, previous: ClassList = {}): ClassList {
  const next = value ?? {}
  for (const names of Object.keys(previous)) if (!(names in next)) toggleClasses(element, names, false)
  for (const names of Object.keys(next)) toggleClasses(element, names, Boolean(next[names]))
  return { ...next }
}

function toggleClasses(element: Element, names: string, isOn: boolean): void {
  for (const name of names.split(/\s+/)) if (name) element.classList.toggle(name, isOn)
}

/** CSS names, as in a stylesheet: `font-size`, not `fontSize`. */
export type Styles = { [name: Lowercase<string>]: string | number | false | null | undefined }

/** Accepts CSS text or an object. Returns what it applied, to compare with next time. */
export function style(
  element: HTMLElement | SVGElement,
  value: Styles | string | null | undefined,
  previous?: Styles | string,
): Styles | string | undefined {
  if (typeof value === 'string') {
    element.style.cssText = value
    return value
  }
  if (typeof previous === 'string') element.style.cssText = ''

  const next: Record<string, unknown> = value ?? {}
  const before: Record<string, unknown> = typeof previous === 'object' ? previous : {}
  for (const name of Object.keys(before)) if (!(name in next)) setStyleProperty(element, name, null)
  for (const name of Object.keys(next)) if (next[name] !== before[name]) setStyleProperty(element, name, next[name])
  return { ...value }
}

export function setStyleProperty(element: HTMLElement | SVGElement, name: string, value: unknown): void {
  if (isAbsent(value)) element.style.removeProperty(name)
  else element.style.setProperty(name, toText(name, value))
}

export function addEventListener(element: Element, name: string, listener: unknown): void {
  if (listener) element.addEventListener(name, listener as EventListener)
}

/** Calls a `ref={(element) => …}` function. */
export function use(ref: (element: Element) => void, element: Element): void {
  ref(element)
}
