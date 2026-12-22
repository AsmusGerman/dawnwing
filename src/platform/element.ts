import type { Component } from '../component/component'
import { mount } from '../component/mount'
import { isEventProp, type IsPassedAsIs, type PropsInput } from '../component/props'
import { State } from '../signals/signals'

/** Turns the text of an attribute into a value: `String`, `Number`, `Boolean`, `JSON.parse`. */
type Convert<T> = (text: string) => T

interface PropWithDefault<T> {
  from: Convert<T>
  /** Used while the attribute is missing. */
  default: T
}

type DataProp<P> = { [Name in keyof P]: IsPassedAsIs<Name> extends true ? never : Name }[keyof P]
type OptionalProp<P> = { [Name in keyof P]-?: {} extends Pick<P, Name> ? Name : never }[keyof P]

/** HTML cannot promise that an attribute is there, so a prop that is required needs a default. */
type PropOptions<P> = {
  [Name in Extract<DataProp<P>, OptionalProp<P>>]?:
    | Convert<Exclude<P[Name], undefined>>
    | PropWithDefault<Exclude<P[Name], undefined>>
} & {
  [Name in Exclude<DataProp<P>, OptionalProp<P> | undefined>]: PropWithDefault<P[Name]>
}

export interface ElementOptions<P> {
  props: PropOptions<P>
}

type OptionsArgument<P> = {} extends PropOptions<P> ? [options?: ElementOptions<P>] : [options: ElementOptions<P>]

/** The class of the element, for `new` and for types. Its data props are properties. */
export type ElementClass<P> = new () => HTMLElement & Pick<P, Extract<DataProp<P>, keyof P>>

interface PropDefinition {
  name: string
  attribute: string
  convert: Convert<unknown>
  default: unknown
}

/**
 * Makes a component available as an HTML element, for any page or framework.
 *
 * ```tsx
 * defineElement('task-counter', Counter, {
 *   props: { label: String, start: { from: Number, default: 0 } },
 * })
 * ```
 * ```html
 * <task-counter label="Tasks" start="3"></task-counter>
 * ```
 *
 * - Props can be set as attributes (`max-size="3"`) or as properties (`element.maxSize = 3`).
 * - Event props become DOM events: `onItemAdd(item)` sends `item-add`, with `item` as its `detail`.
 * - What is inside the element is passed as `children`.
 */
export function defineElement<P extends object>(
  tag: string,
  component: Component<P>,
  ...[options]: OptionsArgument<P>
): ElementClass<P> {
  const props = readOptions((options?.props ?? {}) as Record<string, Convert<unknown> | PropWithDefault<unknown>>)
  const byAttribute = new Map(props.map((prop) => [prop.attribute, prop]))

  class DawnwingElement extends HTMLElement {
    static observedAttributes = [...byAttribute.keys()]

    readonly #values = new Map(props.map((prop) => [prop.name, new State(prop.default)]))
    #unmount: (() => void) | undefined
    #children: ChildNode[] = []

    constructor() {
      super()
      for (const { name } of props) this.#adoptEarlyValue(name)
    }

    connectedCallback(): void {
      // While the page is still loading, what is inside the element may not be there yet.
      if (document.readyState !== 'loading') this.#mount()
      else document.addEventListener('DOMContentLoaded', () => this.#mount(), { once: true })
    }

    disconnectedCallback(): void {
      // Moving an element removes it first. Only stop if it is still gone a moment later.
      queueMicrotask(() => {
        if (!this.isConnected) this.#stop()
      })
    }

    /** Its presence tells the browser that `moveBefore` needs no disconnecting. */
    connectedMoveCallback(): void {}

    attributeChangedCallback(attribute: string, _previous: string | null, text: string | null): void {
      const prop = byAttribute.get(attribute)!
      this.#values.get(prop.name)!.set(valueOf(prop, text, tag))
    }

    getProp(name: string): unknown {
      return this.#values.get(name)!.get()
    }

    setProp(name: string, value: unknown): void {
      const prop = props.find((prop) => prop.name === name)!
      this.#values.get(name)!.set(value === undefined ? prop.default : value)
    }

    #mount(): void {
      if (this.#unmount || !this.isConnected) return
      this.#children = [...this.childNodes]
      this.replaceChildren()
      this.#unmount = mount(() => component(this.#input() as PropsInput<P>), this)
    }

    #stop(): void {
      if (!this.#unmount) return
      this.#unmount()
      this.#unmount = undefined
      // Put back what was inside, so that the element works again if it returns to the page.
      this.replaceChildren(...this.#children)
    }

    #input(): Record<string, unknown> {
      const input: Record<string, unknown> = { ...Object.fromEntries(this.#values) }
      if (this.#children.length > 0) input.children = this.#children
      return new Proxy(input, {
        get: (target, name) => {
          if (typeof name === 'string' && isEventProp(name)) return (detail: unknown) => this.#send(name, detail)
          return Reflect.get(target, name)
        },
      })
    }

    #send(eventProp: string, detail: unknown): void {
      const name = toKebabCase(eventProp.slice(2))
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }))
    }

    /** A page may set `element.user = …` before this script has loaded. */
    #adoptEarlyValue(name: string): void {
      if (!Object.hasOwn(this, name)) return
      const element = this as unknown as Record<string, unknown>
      const value = element[name]
      delete element[name]
      element[name] = value
    }
  }

  for (const { name } of props) {
    Object.defineProperty(DawnwingElement.prototype, name, {
      configurable: true,
      enumerable: true,
      get(this: DawnwingElement) {
        return this.getProp(name)
      },
      set(this: DawnwingElement, value: unknown) {
        this.setProp(name, value)
      },
    })
  }

  customElements.define(tag, DawnwingElement)
  return DawnwingElement as unknown as ElementClass<P>
}

function readOptions(options: Record<string, Convert<unknown> | PropWithDefault<unknown>>): PropDefinition[] {
  return Object.entries(options).map(([name, option]) => {
    const convert = typeof option === 'function' ? option : option.from
    const isFlag = (convert as unknown) === Boolean
    return {
      name,
      attribute: toKebabCase(name),
      convert,
      default: typeof option === 'function' ? (isFlag ? false : undefined) : option.default,
    }
  })
}

function valueOf(prop: PropDefinition, text: string | null, tag: string): unknown {
  // As in HTML: `<my-menu open>` is true whatever its text is, and false without the attribute.
  if ((prop.convert as unknown) === Boolean) return text !== null
  if (text === null) return prop.default
  try {
    return prop.convert(text)
  } catch (error) {
    throw new Error(`[dawnwing] <${tag}> cannot read its attribute ${prop.attribute}="${text}".`, { cause: error })
  }
}

/** `maxSize` and `MaxSize` become `max-size`. */
function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter, index) => (index > 0 ? '-' : '') + letter.toLowerCase())
}
