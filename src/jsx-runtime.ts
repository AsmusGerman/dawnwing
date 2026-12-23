import type { ClassList, Styles } from './render/attributes'
import type { Renderable } from './render/renderable'

/**
 * Types only: JSX is compiled away. Attribute types come from the DOM's own types, so they
 * cover every element without a list to maintain.
 *
 * Attributes take values, not signals: write `value={name.get()}`.
 */

type Absent = null | undefined

/** A number is fine for text too: `value={5}`, `id={task.id}`. In HTML, all of it is text in the end. */
type AttributeValue<T> = T extends boolean ? boolean : number | string

/** `form.email` is the control with that name, so a form seems to have every property there is. */
type IsAnyName<Name> = string extends Name ? true : false

/** `disabled`, `tabIndex` and also `tabindex`: every simple property the element has. */
type Attributes<E> = {
  [Name in keyof E as IsAnyName<Name> extends true
    ? never
    : Name extends string
      ? E[Name] extends string | number | boolean | null
        ? Name | Lowercase<Name>
        : never
      : never]?: AttributeValue<NonNullable<E[Name]>> | Absent
}

type Listeners<E> = {
  [Name in keyof GlobalEventHandlersEventMap as `on${Capitalize<Name>}`]?:
    | ((event: GlobalEventHandlersEventMap[Name] & { readonly currentTarget: E }) => void)
    | Absent
}

interface SpecialAttributes<E> {
  children?: Renderable
  ref?: ((element: E) => void) | E
  class?: string | false | Absent
  classList?: ClassList
  style?: string | Styles
  for?: string
  form?: string
  list?: string
  role?: string | Absent
  /** `aria-label`, `data-id`, `accept-charset`. */
  [dashed: `${string}-${string}`]: unknown
  /** `on:my-event`, `class:active`, `style:color`, `prop:value`, `attr:value`. */
  [directive: `${string}:${string}`]: unknown
}

type ElementProps<E> = Omit<Attributes<E>, keyof SpecialAttributes<E>> & Listeners<E> & SpecialAttributes<E>

export namespace JSX {
  export type Element = Renderable
  export interface ElementChildrenAttribute {
    children: {}
  }
  type HTMLElements = { [Tag in keyof HTMLElementTagNameMap]: ElementProps<HTMLElementTagNameMap[Tag]> }
  type SVGElements = {
    [Tag in Exclude<keyof SVGElementTagNameMap, keyof HTMLElementTagNameMap>]: Listeners<SVGElementTagNameMap[Tag]> &
      Pick<SpecialAttributes<SVGElementTagNameMap[Tag]>, 'ref'> & { [attribute: string]: unknown }
  }
  export interface IntrinsicElements extends HTMLElements, SVGElements {
    /** Custom elements. */
    [tag: `${string}-${string}`]: { [attribute: string]: unknown }
  }
}
