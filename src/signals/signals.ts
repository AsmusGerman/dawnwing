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

/** A computed or a reaction: something that reads. */
interface Reader extends ReactiveNode {
  /** Makes it depend on a signal of another copy. The same function in all readers of one copy. */
  readonly follow: (this: Reader, source: Watchable) => void
}

/** What a copy of Dawnwing needs to know about a signal of another. */
interface Watchable {
  watch(onChange: () => void): () => void
}

/**
 * A page can have more than one copy of Dawnwing, for example when two widgets were built apart.
 * Each copy has its own graph. They share only who is reading now, and use only `Reader` and
 * `Watchable` of each other, so their versions may differ.
 */
const tracking = ((globalThis as Record<symbol, unknown>)[Symbol.for('dawnwing.tracking')] ??= {
  reader: undefined,
}) as { reader: Reader | undefined }
const IS_SIGNAL = Symbol.for('dawnwing.signal')

let readCycle = 0
let runningReactions = 0
/** Goes up with every change to any signal. */
let changes = 0
/** Whether a computed is letting go of others, and may ask them again later. */
let isResting = false
/** How often a computed needed itself. Until the first time, there is no need to look for circles. */
let circles = 0
/** How many checks are going on, one inside the other. */
let checks = 0
/** Lost their last watcher during a check, which may still need them. Afterwards they let go. */
let left: Computed<unknown>[] = []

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

/** Whether a node that has to be checked leads back to itself. Checking it would never end. */
function isInCircle(node: ReactiveNode, open = new Set<ReactiveNode>(), done = new Set<ReactiveNode>()): boolean {
  if (open.has(node)) return true
  if (done.has(node)) return false
  open.add(node)
  for (let edge = node.deps; edge; edge = edge.nextDep) {
    if (edge.dep.flags & PENDING && isInCircle(edge.dep, open, done)) return true
  }
  open.delete(node)
  done.add(node)
  return false
}

/** Whether something that `node` read has changed. */
function hasChanged(node: ReactiveNode): boolean {
  if (!node.deps) return false
  // In a circle, calculate again: that ends, because a computed that is running refuses to be read.
  if (circles && isInCircle(node)) return true
  checks++
  try {
    return checkDirty(node.deps, node)
  } finally {
    checks--
  }
}

/** For who is reading: call it when it depends on what it read, or that may be let go too. */
function letGo(): void {
  if (checks || left.length === 0) return
  const nodes = left
  left = nodes.filter((node) => node.flags & RUNNING)
  for (const node of nodes) if (!node.subs && !(node.flags & RUNNING)) node.rest()
}

/** Makes whoever is reading now depend on `node`. */
function track(node: State<unknown> | Computed<unknown>): void {
  const { reader } = tracking
  if (!reader) return
  if (reader.follow !== follow) return reader.follow(node)
  // Each pass resets depsTail. A consecutive read already has its local graph edge.
  if (reader.depsTail?.dep !== node) link(node, reader, readCycle)
}

/** Base class of everything readable. */
export abstract class Readable<T> implements ReadonlySignal<T>, Watchable {
  abstract get(): T

  get [IS_SIGNAL](): true {
    return true
  }

  /** For other copies of Dawnwing: calls `onChange` now and after each change, until the result is called. */
  watch(onChange: () => void): () => void {
    const reaction = new Reaction({
      react: () => {
        try {
          this.get()
        } catch {
          // Whoever reads it will get the error too.
        }
        onChange()
      },
      fail: reportError,
    })
    reaction.start()
    return () => reaction.stop()
  }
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
    track(this)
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

/** Stands in for a signal of another copy. Its own value only says that the signal changed. */
class Relay extends State<object | undefined> {
  private readonly stop: () => void

  constructor(private readonly source: Watchable) {
    super(undefined)
    this.stop = source.watch(() => this.set({}))
  }

  unwatched(): void {
    this.stop()
    if (relays.get(this.source) === this) relays.delete(this.source)
    // A computed may remember its value, and must not trust it.
    this.set({})
  }
}

const relays = new WeakMap<Watchable, Relay>()

function follow(this: Reader, source: Watchable): void {
  let relay = relays.get(source)
  if (!relay) relays.set(source, (relay = new Relay(source)))
  // `this` is reading now, so this makes it depend on the relay.
  relay.get()
}

type RememberedSource = State<unknown> | Computed<unknown>

export class Computed<T> extends Readable<T> implements GraphNode, Reader {
  flags = MUTABLE | DIRTY
  subs: Edge = undefined
  subsTail: Edge = undefined
  deps: Edge = undefined
  depsTail: Edge = undefined
  /** What it calculated, or the error if it failed. */
  value: unknown = undefined
  #failed = false
  /** What it read and what that said, in turns. Only while nobody listens. See `rest`. */
  #memories: unknown[] | undefined = undefined
  #restedAt = 0
  /** `changes` at the time that its value changed. */
  #changedAt = -1

  constructor(private readonly calculate: () => T) {
    super()
  }

  get(): T {
    if (this.flags & RUNNING) {
      circles++
      // Whoever reads it has to know when the circle opens again.
      track(this)
      throw new Error('[dawnwing] A computed signal cannot read itself, directly or through others.')
    }
    if (this.#isOutOfDate()) this.refresh()
    if (tracking.reader) track(this)
    else if (!this.subs) this.rest()
    letGo()
    if (this.#failed) throw this.value
    return this.value as T
  }

  get follow(): Reader['follow'] {
    return follow
  }

  #isOutOfDate(): boolean {
    if (this.#memories) return !this.#wake()
    if (this.flags & DIRTY) return true
    if (!(this.flags & PENDING)) return false
    if (hasChanged(this)) return true
    this.flags &= ~PENDING
    return false
  }

  refresh(): boolean {
    // Whoever asks depends on it, and may be what it is reading now. Calculating that again tells.
    if (this.flags & RUNNING) return true
    const value = this.value
    const failed = this.#failed
    const outerReader = tracking.reader
    tracking.reader = this
    this.depsTail = undefined
    // Dirty until it is done, so that it does not pass for up to date in the meantime.
    this.flags = MUTABLE | RUNNING | DIRTY
    readCycle++

    try {
      this.value = this.calculate()
      this.#failed = false
    } catch (caught) {
      // Remember the error, so that every reader sees it, not only the first.
      this.value = caught
      this.#failed = true
    } finally {
      tracking.reader = outerReader
      this.#memories = undefined
      // Still running: one of them may be itself, and then nobody watches it for a moment.
      dropStaleDependencies(this)
      this.flags = MUTABLE
    }

    const isChanged = failed !== this.#failed || !Object.is(value, this.value)
    // The engine does this too, but not if it thinks that only one is watching. In a circle, others may
    // have left since it looked.
    if (isChanged) {
      this.#changedAt = changes
      if (this.subs) shallowPropagate(this.subs)
    }
    // In a circle, this may be the second time for the same change. Whoever asks has not heard of it.
    return isChanged || (circles > 0 && this.#changedAt === changes)
  }

  unwatched(): void {
    if (checks) {
      left.push(this)
      return
    }
    // In a circle, the last one that watched can leave while this is still being calculated.
    if (this.flags & RUNNING) return
    if (isResting) return this.rest()
    if (!this.deps) return
    dropAllDependencies(this)
    this.flags = MUTABLE | DIRTY
  }

  /**
   * Nobody is listening. Signals must not keep this computed alive, so it lets go of them. It
   * remembers what they said, to know later whether its value is still right.
   */
  rest(): void {
    if (!this.deps) return
    if (checks) {
      left.push(this)
      return
    }
    if (this.flags & (DIRTY | PENDING)) {
      // What it read may have changed since.
      dropAllDependencies(this)
      this.flags = MUTABLE | DIRTY
      return
    }
    this.#memories = []
    for (let edge: Edge = this.deps; edge; edge = edge.nextDep) {
      const source = edge.dep as RememberedSource
      this.#memories.push(source, source.value)
    }
    this.#restedAt = changes
    const wasResting = isResting
    isResting = true
    dropAllDependencies(this)
    isResting = wasResting
  }

  /** Returns whether the value is still right. If someone listens now, it follows its signals again. */
  #wake(): boolean {
    if (!tracking.reader && this.#restedAt === changes) return true
    const memories = this.#memories!
    const outerReader = tracking.reader
    tracking.reader &&= this
    this.#memories = undefined
    this.depsTail = undefined
    this.flags |= RUNNING
    readCycle++
    try {
      for (let i = 0; i < memories.length; i += 2) {
        const source = memories[i] as RememberedSource
        if (!Object.is(source.get(), memories[i + 1])) return false
      }
    } catch {
      return false
    } finally {
      tracking.reader = outerReader
      this.flags &= ~RUNNING
    }
    if (!tracking.reader) {
      this.#memories = memories
      this.#restedAt = changes
    }
    return true
  }
}

let nextId = 0

/** Calls `owner.react` on start, and again after any signal it read has changed. */
export class Reaction implements GraphNode, Job, Reader {
  readonly id = nextId++
  flags = WATCHING
  subs: Edge = undefined
  subsTail: Edge = undefined
  deps: Edge = undefined
  depsTail: Edge = undefined

  /** `owner.react` is called on an object, not a closure, to save memory: there are many reactions. */
  constructor(private readonly owner: { react(): void; fail(error: unknown): void }) {}

  get follow(): Reader['follow'] {
    return follow
  }

  start(): void {
    const outerReader = tracking.reader
    tracking.reader = this
    this.depsTail = undefined
    this.flags = WATCHING | RUNNING
    readCycle++
    runningReactions++

    try {
      this.owner.react()
    } finally {
      runningReactions--
      tracking.reader = outerReader
      if (this.flags !== IDLE) {
        this.flags &= ~RUNNING
        dropStaleDependencies(this)
      }
      letGo()
    }
  }

  update(): void {
    const { flags } = this
    if (flags === IDLE) return
    if (flags & DIRTY || (flags & PENDING && hasChanged(this))) this.start()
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
  return (value as Record<symbol, unknown> | null | undefined)?.[IS_SIGNAL] === true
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
export function pauseTracking(): Reader | undefined {
  const reader = tracking.reader
  tracking.reader = undefined
  return reader
}

export function isTracking(): boolean {
  return tracking.reader !== undefined
}

export function resumeTracking(reader: Reader | undefined): void {
  tracking.reader = reader
}
