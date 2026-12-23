import { createReactiveSystem, type Link, type ReactiveNode } from 'alien-signals/system'
import { enqueue, type Job } from './queue'

/**
 * This file is the only one that knows about alien-signals. It provides the graph
 * algorithm (who depends on whom, what is out of date); values, errors and timing are ours.
 */

/** A value you can read. Reading it inside a computed or an effect subscribes to it. */
export interface ReadonlySignal<T> {
  get(): T
}

/** A value you can read and change. */
export interface Signal<T> extends ReadonlySignal<T> {
  set(value: T): void
}

// Node states, as alien-signals defines them.
const IDLE = 0
const MUTABLE = 1
const WATCHING = 2
const RUNNING = 4
const DIRTY = 16
const PENDING = 32

type Edge = Link | undefined

interface GraphNode extends ReactiveNode {
  /** Recalculates the node. Returns true if its value changed. */
  refresh?(): boolean
  /** Called when nothing depends on the node any more. */
  unwatched?(): void
}

let activeReader: ReactiveNode | undefined
let readCycle = 0
let runningReactions = 0
/** Goes up with every change to any signal. */
let changes = 0
/** Whether a computed is letting go of others, and may ask them again later. */
let isResting = false

const { link, unlink, propagate, checkDirty, shallowPropagate } = createReactiveSystem({
  update: (node: GraphNode) => node.refresh?.() ?? false,
  notify: (node) => {
    node.flags &= ~WATCHING
    enqueue(node as Reaction)
  },
  unwatched: (node: GraphNode) => node.unwatched?.(),
})

/** Drops the dependencies that `node` did not read in its latest run. */
function dropStaleDependencies(node: ReactiveNode): void {
  let edge = node.depsTail ? node.depsTail.nextDep : node.deps
  while (edge) edge = unlink(edge, node)
}

function dropAllDependencies(node: ReactiveNode): void {
  node.depsTail = undefined
  dropStaleDependencies(node)
}

/** Base class of everything readable, so that `isSignal` is one cheap check. */
export abstract class Readable<T> implements ReadonlySignal<T> {
  abstract get(): T
}

export class State<T> extends Readable<T> implements GraphNode, Signal<T> {
  flags = MUTABLE
  subs: Edge = undefined
  subsTail: Edge = undefined
  private next: T

  /** `value` may be out of date: use `get()`. */
  constructor(public value: T) {
    super()
    this.next = value
  }

  get(): T {
    if (this.flags & DIRTY && this.refresh() && this.subs) shallowPropagate(this.subs)
    if (activeReader) link(this, activeReader, readCycle)
    return this.value
  }

  set(value: T): void {
    if (Object.is(this.next, value)) return
    this.next = value
    this.flags = MUTABLE | DIRTY
    changes++
    if (this.subs) propagate(this.subs, runningReactions > 0)
  }

  refresh(): boolean {
    const previous = this.value
    this.flags = MUTABLE
    this.value = this.next
    return !Object.is(previous, this.value)
  }
}

/** What a computed read, and the value it got. */
interface Memory {
  source: State<unknown> | Computed<unknown>
  value: unknown
}

export class Computed<T> extends Readable<T> implements GraphNode {
  flags = MUTABLE | DIRTY
  subs: Edge = undefined
  subsTail: Edge = undefined
  deps: Edge = undefined
  depsTail: Edge = undefined
  /** What it calculated, or the error if it failed. */
  value: unknown = undefined
  private failed = false
  /** Only while nobody listens. See `rest`. */
  private memories: Memory[] | undefined = undefined
  private restedAt = 0

  constructor(private readonly calculate: () => T) {
    super()
  }

  get(): T {
    if (this.flags & RUNNING) throw new Error('[dawnwing] A computed signal cannot read itself.')
    if (this.isOutOfDate() && this.refresh() && this.subs) shallowPropagate(this.subs)
    if (activeReader) link(this, activeReader, readCycle)
    else if (!this.subs) this.rest()
    if (this.failed) throw this.value
    return this.value as T
  }

  private isOutOfDate(): boolean {
    if (this.memories) return !this.wake()
    if (this.flags & DIRTY) return true
    if (!(this.flags & PENDING)) return false
    if (this.deps && checkDirty(this.deps, this)) return true
    this.flags &= ~PENDING
    return false
  }

  refresh(): boolean {
    const { value, failed } = this
    const outerReader = activeReader
    activeReader = this
    this.depsTail = undefined
    this.flags = MUTABLE | RUNNING
    readCycle++

    try {
      this.value = this.calculate()
      this.failed = false
    } catch (caught) {
      // Remember the error, so that every reader sees it, not only the first.
      this.value = caught
      this.failed = true
    } finally {
      activeReader = outerReader
      this.flags &= ~RUNNING
      this.memories = undefined
      dropStaleDependencies(this)
    }

    return failed !== this.failed || !Object.is(value, this.value)
  }

  unwatched(): void {
    if (isResting && !(this.flags & (DIRTY | PENDING))) return this.rest()
    if (!this.deps) return
    dropAllDependencies(this)
    this.flags = MUTABLE | DIRTY
  }

  /**
   * Nobody is listening. Signals must not keep this computed alive, so it lets go of them. It
   * remembers what they said, to know later whether its value is still right.
   */
  private rest(): void {
    if (!this.deps) return
    this.memories = []
    for (let edge: Edge = this.deps; edge; edge = edge.nextDep) {
      const source = edge.dep as Memory['source']
      this.memories.push({ source, value: source.value })
    }
    this.restedAt = changes
    const wasResting = isResting
    isResting = true
    dropAllDependencies(this)
    isResting = wasResting
  }

  /** Returns whether the value is still right. If someone listens now, it follows its signals again. */
  private wake(): boolean {
    if (!activeReader && this.restedAt === changes) return true
    const memories = this.memories!
    const outerReader = activeReader
    activeReader &&= this
    this.memories = undefined
    this.depsTail = undefined
    readCycle++
    try {
      if (!memories.every(({ source, value }) => Object.is(source.get(), value))) return false
    } catch {
      return false
    } finally {
      activeReader = outerReader
    }
    if (!activeReader) {
      this.memories = memories
      this.restedAt = changes
    }
    return true
  }
}

let nextId = 0

/** Calls `owner.react` on start, and again after any signal it read has changed. */
export class Reaction implements GraphNode, Job {
  readonly id = nextId++
  flags = WATCHING
  subs: Edge = undefined
  subsTail: Edge = undefined
  deps: Edge = undefined
  depsTail: Edge = undefined

  /** `owner.react` is called on an object, not a closure, to save memory: there are many reactions. */
  constructor(private readonly owner: { react(): void; fail(error: unknown): void }) {}

  start(): void {
    const outerReader = activeReader
    activeReader = this
    this.depsTail = undefined
    this.flags = WATCHING | RUNNING
    readCycle++
    runningReactions++

    try {
      this.owner.react()
    } finally {
      runningReactions--
      activeReader = outerReader
      if (this.flags !== IDLE) {
        this.flags &= ~RUNNING
        dropStaleDependencies(this)
      }
    }
  }

  update(): void {
    const { flags } = this
    if (flags === IDLE) return
    if (flags & DIRTY || (flags & PENDING && this.deps && checkDirty(this.deps, this))) this.start()
    else this.flags = WATCHING
  }

  fail(error: unknown): void {
    this.owner.fail(error)
  }

  stop(): void {
    this.flags = IDLE
    dropAllDependencies(this)
  }
}

export function signal<T>(value: T): Signal<T> {
  return new State(value)
}

/** A value derived from other signals. It is calculated when read, and only if something changed. */
export function computed<T>(calculate: () => T): ReadonlySignal<T> {
  return new Computed(calculate)
}

export function isSignal(value: unknown): value is ReadonlySignal<unknown> {
  return value instanceof Readable
}

/** Reads signals inside `fn` without subscribing to them. */
export function untracked<T>(fn: () => T): T {
  const reader = pauseTracking()
  try {
    return fn()
  } finally {
    resumeTracking(reader)
  }
}

/** `untracked` without a closure, for hot paths. Always pair it with `resumeTracking`. */
export function pauseTracking(): ReactiveNode | undefined {
  const reader = activeReader
  activeReader = undefined
  return reader
}

export function isTracking(): boolean {
  return activeReader !== undefined
}

export function resumeTracking(reader: ReactiveNode | undefined): void {
  activeReader = reader
}
