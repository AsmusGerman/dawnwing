import { Effect } from '../lifetime/effect'
import { requireScope, type Scope } from '../lifetime/scope'

/** Runs compiled bindings again when a signal in them changes. `previous` is the last result. */
class Binding<T> extends Effect {
  constructor(
    parent: Scope,
    private readonly apply: (previous: T) => T,
    private value: T,
  ) {
    super(parent)
  }

  protected execute(): void {
    this.value = this.apply(this.value)
  }
}

export function bind<T>(apply: (previous: T) => T, initial: T): void {
  new Binding(requireScope('An element'), apply, initial).start()
}
