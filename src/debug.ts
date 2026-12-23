import { Effect } from './lifetime/effect'
import { requireScope } from './lifetime/scope'
import { untracked } from './signals/signals'

export type TraceEvent =
  | { type: 'invalidate' | 'dispose' }
  | { type: 'run'; dependencies: readonly object[] }

/** An opt-in effect that reports graph events without tracking reads made by the reporter. */
export function traceEffect(fn: () => void, report: (event: TraceEvent) => void): void {
  new TracedEffect(fn, report).start()
}

class TracedEffect extends Effect {
  constructor(private readonly runEffect: () => void, private readonly report: (event: TraceEvent) => void) {
    super(requireScope('traceEffect()'))
    // Decorate only this reaction. A dirty check may skip the execution entirely.
    const reaction = this.reaction
    const update = reaction.update.bind(reaction)
    reaction.update = () => {
      if (!this.isDisposed) this.emit({ type: 'invalidate' })
      update()
    }
    const start = reaction.start.bind(reaction)
    reaction.start = () => {
      start()
      if (this.isDisposed) return
      const dependencies: object[] = []
      for (let edge = reaction.deps; edge; edge = edge.nextDep) dependencies.push(edge.dep)
      this.emit({ type: 'run', dependencies })
    }
  }

  protected execute(): void {
    this.runEffect()
  }

  protected override endLifetime(): void {
    super.endLifetime()
    this.emit({ type: 'dispose' })
  }

  private emit(event: TraceEvent): void {
    try {
      untracked(() => this.report(event))
    } catch (error) {
      reportError(error)
    }
  }
}
