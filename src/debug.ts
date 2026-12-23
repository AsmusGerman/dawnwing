import { Effect } from './lifetime/effect'
import { requireScope } from './lifetime/scope'
import { Computed, untracked } from './signals/signals'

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

/** Capture during the run event, before another update can change the graph. */
export function dependencyDiagram(
  event: Extract<TraceEvent, { type: 'run' }>,
  names?: ReadonlyMap<object, string>,
): string {
  const lines = ['flowchart LR', '  effect["Effect"]']
  const ids = new Map<object, string>()
  const edges = new Set<string>()
  const pending: object[] = []
  function connect(source: object, target: string): void {
    let id = ids.get(source)
    if (!id) {
      id = 'n' + ids.size
      ids.set(source, id)
      pending.push(source)
      const name = names?.get(source)?.replace(/[^a-zA-Z0-9 _.-]/g, '_').slice(0, 80)
      const kind = source instanceof Computed ? 'Computed' : 'Source'
      lines.push(`  ${id}["${name || kind + ' ' + ids.size}"]`)
    }
    edges.add(`  ${id} --> ${target}`)
  }
  for (const source of event.dependencies) connect(source, 'effect')
  // Only inspect local computed links. Never evaluate getters or cross a relay.
  for (const node of pending) {
    if (!(node instanceof Computed)) continue
    for (let edge = node.deps; edge; edge = edge.nextDep) connect(edge.dep, ids.get(node)!)
  }
  return [...lines, ...edges].join('\n')
}
