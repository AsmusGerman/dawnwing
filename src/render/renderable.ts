import type { ReadonlySignal } from '../signals/signals'

/** Anything that can appear between two tags. */
export type Renderable =
  | Node
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | ReadonlySignal<unknown>
  | Block
  | (() => Renderable)
  | readonly Renderable[]

/** Content that puts itself in the page and keeps itself up to date, such as a view. */
export abstract class Block {
  /**
   * Adds the content to `parent`, before `before` (or at the end if that is null).
   * `isOnlyChild` promises that nothing else will ever be inside `parent`.
   */
  abstract attach(parent: Node, before: Node | null, isOnlyChild: boolean): void
}

/** An empty text node: takes no space, and marks a position between other nodes. */
export function createAnchor(): Text {
  return document.createTextNode('')
}

/** Removes `first`, `last` and everything between them. They must be siblings. */
export function removeRange(first: Node, last: Node): void {
  const parent = first.parentNode
  if (!parent) return
  while (first !== last) {
    const next = first.nextSibling!
    parent.removeChild(first)
    first = next
  }
  parent.removeChild(last)
}

/** Moves `first`, `last` and everything between them. They must be siblings. */
export function moveRange(first: Node, last: Node, parent: Node, before: Node | null): void {
  while (first !== last) {
    const next = first.nextSibling!
    parent.insertBefore(first, before)
    first = next
  }
  parent.insertBefore(last, before)
}
