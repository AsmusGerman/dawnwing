import { Effect } from '../lifetime/effect'
import { enterScope, leaveScope, requireScope, Scope } from '../lifetime/scope'
import { pauseTracking, Readable, resumeTracking, State, type ReadonlySignal } from '../signals/signals'
import { childrenOf, isLazyChildren } from './children'
import { Slot } from './insert'
import { rowsThatStay } from './moves'
import { Block, createAnchor, moveRange, removeRange, type Renderable } from './renderable'

export type Key = unknown

export type RowRenderer<T> = (item: ReadonlySignal<T>, index: ReadonlySignal<number>) => Renderable

/** Use it as a tag. Its child is what to show for each item: a function, or fixed content. */
export type View<T> = (props: { children?: RowRenderer<T> | Renderable }) => Block

/**
 * The building block of the library: shows one row for each item that `read` returns.
 *
 * A row lives as long as its key is present. When the item behind a key changes, the row stays
 * and its `item` signal updates. A list has many rows; a condition has one or none.
 */
export function view<T>(read: () => readonly T[], key: (item: T, index: number) => Key = byIndex): View<T> {
  return (props) => new ViewBlock(read, key, props)
}

const byIndex = (_item: unknown, index: number): Key => index

class ViewBlock<T> extends Block {
  constructor(
    private readonly read: () => readonly T[],
    private readonly key: (item: T, index: number) => Key,
    private readonly props: { children?: RowRenderer<T> | Renderable },
  ) {
    super()
  }

  attach(parent: Node, before: Node | null, isOnlyChild: boolean): void {
    // The rows end where this anchor is, whatever changes around the view later.
    let end = before
    if (!isOnlyChild) parent.insertBefore((end = createAnchor()), before)
    const children = childrenOf(this.props) as RowRenderer<T> | Renderable
    new Rows(this.read, this.key, children, parent, end, isOnlyChild).start()
  }
}

/** One item on screen. Its nodes go from `first` to `last`, often the same node. */
class Row<T> extends Scope {
  first!: Node
  last!: Node
  readonly item: State<T>
  private indexSignal: State<number> | undefined = undefined

  constructor(
    parent: Scope,
    readonly key: Key,
    item: T,
    private index: number,
  ) {
    super(parent)
    this.item = new State(item)
  }

  update(item: T, index: number): void {
    this.item.set(item)
    this.index = index
    this.indexSignal?.set(index)
  }

  /** Most rows never use their index, so its signal is created on the first read. */
  getIndex(): number {
    this.indexSignal ??= new State(this.index)
    return this.indexSignal.get()
  }
}

class RowIndex extends Readable<number> {
  constructor(private readonly row: Row<unknown>) {
    super()
  }

  get(): number {
    return this.row.getIndex()
  }
}

/** Keeps the rows on screen equal to the items, with as few DOM operations as possible. */
class Rows<T> extends Effect {
  private rows: Row<T>[] = []

  constructor(
    private readonly read: () => readonly T[],
    private readonly key: (item: T, index: number) => Key,
    private readonly children: RowRenderer<T> | Renderable,
    private readonly host: Node,
    private readonly endAnchor: Node | null,
    private readonly isOnlyChild: boolean,
  ) {
    super(requireScope('A view'))
  }

  protected execute(): void {
    const items = this.read()
    // Rows subscribe to what they read themselves. The list must only depend on `read`.
    const reader = pauseTracking()
    try {
      this.show(items, this.keysOf(items))
    } finally {
      resumeTracking(reader)
    }
  }

  private keysOf(items: readonly T[]): Key[] {
    const keys = items.map(this.key)
    if (keys.length > 1 && new Set(keys).size !== keys.length) {
      const repeated = keys.find((key, index) => keys.indexOf(key) !== index)
      throw new Error(`[dawnwing] Two items have the key ${String(repeated)}. Keys must be unique within a list.`)
    }
    return keys
  }

  private show(items: readonly T[], keys: readonly Key[]): void {
    const old = this.rows
    const next = new Array<Row<T>>(items.length)
    try {
      if (items.length === 0) this.removeAll(old)
      else this.reconcile(old, next, items, keys)
      this.rows = next
    } catch (error) {
      // A row failed to render. Show nothing rather than a half-updated list.
      this.rows = []
      for (const row of new Set([...old, ...next])) if (row) this.removeRow(row)
      throw error
    }
  }

  private reconcile(old: Row<T>[], next: Row<T>[], items: readonly T[], keys: readonly Key[]): void {
    // Most changes touch a small part of the list: skip what is equal at both ends.
    let start = 0
    let oldEnd = old.length
    let newEnd = items.length
    while (start < oldEnd && start < newEnd && old[start]!.key === keys[start]) {
      next[start] = old[start]!
      next[start]!.update(items[start]!, start)
      start++
    }
    while (oldEnd > start && newEnd > start && old[oldEnd - 1]!.key === keys[newEnd - 1]) {
      const row = old[--oldEnd]!
      next[--newEnd] = row
      row.update(items[newEnd]!, newEnd)
    }

    const after = next[newEnd]?.first ?? this.endAnchor

    if (start === oldEnd) {
      for (let i = start; i < newEnd; i++) this.addRow(next, items, keys, i, after)
    } else if (start === newEnd) {
      for (let i = start; i < oldEnd; i++) this.removeRow(old[i]!)
    } else {
      this.reconcileMiddle(old, next, items, keys, start, oldEnd, newEnd, after)
    }
  }

  /** Between `start` and the ends, rows may be new, gone or moved. */
  private reconcileMiddle(
    old: Row<T>[],
    next: Row<T>[],
    items: readonly T[],
    keys: readonly Key[],
    start: number,
    oldEnd: number,
    newEnd: number,
    after: Node | null,
  ): void {
    const newIndexes = new Map<Key, number>()
    for (let i = start; i < newEnd; i++) newIndexes.set(keys[i], i)

    // For each new position: where its row was before, or -1 if it is new.
    const oldIndexes = new Int32Array(newEnd - start).fill(-1)
    let lastIndex = -1
    let reordered = false
    const gone: Row<T>[] = []
    for (let i = start; i < oldEnd; i++) {
      const row = old[i]!
      const index = newIndexes.get(row.key)
      if (index === undefined) gone.push(row)
      else {
        if (index < lastIndex) reordered = true
        lastIndex = index
        next[index] = row
        oldIndexes[index - start] = i
      }
    }

    if (gone.length === old.length) this.removeAll(gone)
    else for (const row of gone) this.removeRow(row)

    // Backwards, so that the row after the current one is always in its final place.
    const staying = reordered ? rowsThatStay(oldIndexes) : undefined
    let nextToStay = staying ? staying.length - 1 : -1
    for (let i = newEnd - 1; i >= start; i--) {
      const row = next[i]
      if (!row) this.addRow(next, items, keys, i, after)
      else {
        row.update(items[i]!, i)
        if (!staying) {
          after = row.first
          continue
        }
        if (staying[nextToStay] === i - start) nextToStay--
        else moveRange(row.first, row.last, this.parentNode(), after)
      }
      after = next[i]!.first
    }
  }

  private addRow(next: Row<T>[], items: readonly T[], keys: readonly Key[], index: number, before: Node | null): void {
    // Its parent is the scope around the view: this effect's own scope is cleared on every run.
    const row = new Row(this.parent!, keys[index], items[index]!, index)
    const outer = enterScope(row)
    try {
      this.render(row, before)
      next[index] = row
    } catch (error) {
      row.dispose()
      throw error
    } finally {
      leaveScope(outer)
    }
  }

  private render(row: Row<T>, before: Node | null): void {
    const content = this.contentOf(row)
    const parent = this.parentNode()

    if (content instanceof Node && !(content instanceof DocumentFragment)) {
      row.first = row.last = content
      parent.insertBefore(content, before)
      return
    }

    // A slot shows anything. Most content never changes itself, and then its own nodes mark where
    // the row starts and ends.
    const slot = new Slot(parent, before, typeof content === 'function' ? content : () => content, false)
    try {
      slot.start()
    } catch (error) {
      slot.remove()
      throw error
    }
    row.first = slot.first!
    row.last = slot.last!
    if (!slot.canChange()) return
    row.first = parent.insertBefore(createAnchor(), row.first)
    row.last = parent.insertBefore(createAnchor(), row.last.nextSibling)
  }

  private contentOf(row: Row<T>): Renderable {
    const { children } = this
    if (typeof children !== 'function') return children
    const render = children as RowRenderer<T>
    const index = new RowIndex(row)
    return isLazyChildren(children) ? () => render(row.item, index) : render(row.item, index)
  }

  private removeRow(row: Row<T>): void {
    row.dispose()
    removeRange(row.first, row.last)
  }

  private removeAll(rows: Row<T>[]): void {
    if (rows.length === 0) return
    for (const row of rows) row.dispose()
    // Much faster than removing the rows one by one.
    if (this.isOnlyChild) this.host.textContent = ''
    else removeRange(rows[0]!.first, rows[rows.length - 1]!.last)
  }

  /** Not always `host`: content built inside a fragment moves to its real parent later. */
  private parentNode(): Node {
    return this.isOnlyChild ? this.host : this.endAnchor!.parentNode!
  }
}
