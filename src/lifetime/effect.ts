import { Reaction } from '../signals/signals'
import { enterScope, leaveScope, requireScope, Scope } from './scope'

/**
 * An effect is a scope that runs again when the signals it read change. Whatever it created in
 * the previous run is cleaned up first.
 *
 * The renderer extends this class instead of passing closures around: there is one effect per
 * dynamic piece of DOM.
 */
export abstract class Effect extends Scope {
  protected readonly reaction = new Reaction(this)

  protected abstract execute(): void

  start(): void {
    try {
      this.reaction.start()
    } catch (error) {
      this.dispose()
      throw error
    }
    // The first run may have disposed its own parent.
    if (this.isDisposed) this.reaction.stop()
  }

  /** Whether it will ever run again: not if it read no signals. */
  canChange(): boolean {
    return this.reaction.deps !== undefined
  }

  /** Called by the signal engine. */
  react(): void {
    this.clear()
    const outer = enterScope(this)
    try {
      this.execute()
    } finally {
      leaveScope(outer)
      // It may have ended itself halfway: also end what it created after that.
      if (this.isDisposed) this.clear()
    }
  }

  protected override endLifetime(): void {
    this.reaction.stop()
    super.endLifetime()
  }
}

class FunctionEffect extends Effect {
  constructor(
    parent: Scope,
    private readonly fn: () => void,
  ) {
    super(parent)
  }

  protected execute(): void {
    this.fn()
  }
}

/**
 * Runs `fn` now, and again whenever a signal it read changes. It ends with the current scope.
 * Use `onCleanup` inside `fn` to undo its work before the next run.
 */
export function effect(fn: () => void): void {
  new FunctionEffect(requireScope('effect()'), fn).start()
}
