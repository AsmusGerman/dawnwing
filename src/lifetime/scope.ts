/**
 * A lifetime. Everything created inside a scope belongs to it: child scopes, effects and
 * cleanups. Disposing the scope ends them all.
 *
 * There is a scope per component, per list row and per effect, so it is kept light: children
 * form a linked list, and the other collections are created on first use.
 */
export class Scope {
  /** Context values provided here. */
  provided: Map<object, unknown> | undefined = undefined
  isDisposed = false

  protected firstChild: Scope | undefined = undefined
  private previous: Scope | undefined = undefined
  private next: Scope | undefined = undefined
  private cleanups: (() => void)[] | undefined = undefined

  constructor(readonly parent: Scope | undefined) {
    if (!parent) return
    this.next = parent.firstChild
    if (this.next) this.next.previous = this
    parent.firstChild = this
  }

  /** Runs `fn` with this as the current scope. */
  run<T>(fn: () => T): T {
    const outer = enterScope(this)
    try {
      return fn()
    } finally {
      leaveScope(outer)
    }
  }

  addCleanup(cleanup: () => void): void {
    if (this.cleanups) this.cleanups.push(cleanup)
    else this.cleanups = [cleanup]
  }

  /**
   * Handles an error that happened inside the scope after its setup, when there is no caller left
   * to catch it. It goes up until a boundary takes it, or else to the page.
   */
  fail(error: unknown): void {
    if (this.parent) this.parent.fail(error)
    else reportError(error)
  }

  dispose(): void {
    if (this.isDisposed) return
    this.detach()
    this.endLifetime()
  }

  /** Ends everything inside the scope, but keeps the scope itself usable. */
  protected clear(): void {
    let child = this.firstChild
    this.firstChild = undefined
    while (child) {
      const { next } = child
      // No need to detach: the whole list of children is going away.
      child.endLifetime()
      child = next
    }

    const { cleanups } = this
    if (!cleanups) return
    this.cleanups = undefined
    for (let i = cleanups.length - 1; i >= 0; i--) {
      try {
        cleanups[i]!()
      } catch (error) {
        // A failing cleanup must not prevent the others from running.
        reportError(error)
      }
    }
  }

  /** Subclasses override this to release what they hold. */
  protected endLifetime(): void {
    if (this.isDisposed) return
    this.isDisposed = true
    this.clear()
  }

  private detach(): void {
    const { parent, previous, next } = this
    if (previous) previous.next = next
    else if (parent?.firstChild === this) parent.firstChild = next
    if (next) next.previous = previous
    this.previous = undefined
    this.next = undefined
  }
}

let currentScope: Scope | undefined

/** `scope.run` without a closure, for hot paths. Always pair it with `leaveScope`. */
export function enterScope(scope: Scope): Scope | undefined {
  const outer = currentScope
  currentScope = scope
  return outer
}

export function leaveScope(outer: Scope | undefined): void {
  currentScope = outer
}

/** The scope being set up right now. `caller` names the function in the error message. */
export function requireScope(caller: string): Scope {
  if (!currentScope) {
    throw new Error(
      `[dawnwing] ${caller} was called outside of setup. Call it directly in a component or in ` +
        'createScope, not after an await or inside an event handler.',
    )
  }
  return currentScope
}

/** Runs `cleanup` when the current scope ends, or before the current effect runs again. */
export function onCleanup(cleanup: () => void): void {
  requireScope('onCleanup()').addCleanup(cleanup)
}

/**
 * Runs `setup` in a new scope and returns a function that ends it. Components do this for you;
 * use it to run effects outside of them. Inside another scope, it ends with that scope.
 */
export function createScope(setup: () => void): () => void {
  const scope = new Scope(currentScope)
  try {
    scope.run(setup)
  } catch (error) {
    scope.dispose()
    throw error
  }
  return () => scope.dispose()
}
