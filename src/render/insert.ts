import { Effect } from '../lifetime/effect'
import { requireScope } from '../lifetime/scope'
import { isSignal } from '../signals/signals'
import { Block, createAnchor, removeRange, type Renderable } from './renderable'

/**
 * Puts `value` inside `parent`. Compiled JSX calls this for every `{expression}` between tags.
 *
 * The compiler leaves `before` undefined when the expression is the only child, and passes null
 * when it comes last after other children.
 */
export function insert(parent: Node, value: Renderable, before?: Node | null): void {
  const isOnlyChild = before === undefined
  if (typeof value === 'function') new Slot(parent, before ?? null, value, isOnlyChild).start()
  else if (value instanceof Block) value.attach(parent, before ?? null, isOnlyChild)
  else place(parent, value, before ?? null)
}

/** Adds `value` before `before`. The parts of it that can change keep themselves up to date. */
export function place(parent: Node, value: Renderable, before: Node | null): void {
  if (isEmpty(value)) return
  if (value instanceof Node) parent.insertBefore(value, before)
  else if (value instanceof Block) value.attach(parent, before, false)
  else if (Array.isArray(value)) for (const item of value) place(parent, item, before)
  else if (typeof value === 'function') new Slot(parent, before, value, false).start()
  else if (isSignal(value)) new Slot(parent, before, () => value.get() as Renderable, false).start()
  else parent.insertBefore(document.createTextNode(String(value)), before)
}

function isEmpty(value: Renderable): value is null | undefined | boolean {
  return value == null || typeof value === 'boolean'
}

function isSingleNode(value: Renderable): value is Node {
  return value instanceof Node && !(value instanceof DocumentFragment)
}

/**
 * One position in the page whose content changes. It holds `first` to `last`: usually a single
 * node, or two anchors with the content between them when there can be several.
 */
export class Slot extends Effect {
  first: Node | null = null
  last: Node | null = null
  private showsText = true

  constructor(
    private readonly host: Node,
    private readonly before: Node | null,
    private readonly read: () => Renderable,
    private readonly isOnlyChild: boolean,
  ) {
    super(requireScope('Dynamic content'))
  }

  protected execute(): void {
    const value = this.read()
    if (isEmpty(value)) this.showText('')
    else if (typeof value === 'object' || typeof value === 'function') this.showContent(value)
    else this.showText(String(value))
  }

  /** Removes what it shows, also when that is only half there after an error. */
  remove(): void {
    if (this.first && this.last) removeRange(this.first, this.last)
  }

  private showText(text: string): void {
    if (this.showsText) {
      if (this.first) {
        setText(this.first as Text, text)
        return
      }
      // Fast path for `<td>{name.get()}</td>`: let the browser create the text node.
      if (this.isOnlyChild && text !== '') {
        const existing = this.host.firstChild
        if (existing) setText((this.first = this.last = existing as Text), text)
        else this.host.textContent = text
        return
      }
    }
    this.replaceWith(document.createTextNode(text))
    this.showsText = true
  }

  private showContent(value: Renderable): void {
    if (isSingleNode(value)) {
      const isSame = value === this.first && value === this.last
      if (!isSame) this.replaceWith(value)
      this.showsText = false
      return
    }

    const start = createAnchor()
    const end = createAnchor()
    this.replaceWith(start)
    this.showsText = false
    const parent = start.parentNode!
    parent.insertBefore(end, start.nextSibling)
    this.last = end
    place(parent, value, end)
  }

  private replaceWith(node: Node): void {
    if (!this.first && this.isOnlyChild) this.first = this.last = this.host.firstChild
    const { first, last } = this

    if (first && last) {
      first.parentNode!.insertBefore(node, first)
      if (node !== first) removeRange(first, last)
    } else {
      this.host.insertBefore(node, this.before)
    }
    this.first = this.last = node
  }
}

function setText(node: Text, text: string): void {
  if (node.data !== text) node.data = text
}
